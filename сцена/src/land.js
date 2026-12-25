// Земля по всему кругу: рельеф, цвет полей, дорога, мягкие тени у стен.
import * as T from 'three'
import { material } from './light.js'
import { data, tex } from './load.js'

export const CX = 2; export const CY = 8          // середина карт (в метрах исходной сцены: x вправо, y на север)
export const ZONE = { value: new T.Vector4(0, 0, 1, 0) }   // «сорок дворов»: где поля уступают место выгону
export const BALD = { value: Array.from({ length: 6 }, () => new T.Vector3(0, 0, -1)) }      // и где зарастают места спрятанных соседних изб
export const ZONE_GLSL = 'uniform vec4 uZone; uniform vec3 uBald[6]; float bald(vec2 p) { float m = 0.; for (int i = 0; i < 6; i++) if (uBald[i].z > 0.) m = max(m, 1. - smoothstep(uBald[i].z * .78, uBald[i].z, distance(p, uBald[i].xy))); return m; }\n'

const VERT = /* glsl */`
in vec3 position, normal; out vec3 vP, vN;
void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`

// Травяной ковёр: фактура «трава сверху», одна и та же для земли под травинками и для дальних склонов.
export const CARPET = /* glsl */`
uniform sampler2D uTurf;
vec3 turfAt(vec2 p, float mixer) { vec3 a = texture(uTurf, p * .4167).rgb, b = texture(uTurf, vec2(p.y * .81 - p.x * .59, p.x * .81 + p.y * .59) * .271 + .37).rgb; return mix(a, b, mixer); }
vec3 grassTint(float hue, float dry) { return mix(mix(vec3(.105, .196, .020), vec3(.262, .338, .042), hue), vec3(.372, .325, .062), dry * .55); }
`

const FRAG = CARPET + ZONE_GLSL + /* glsl */`
in vec3 vP, vN; out vec4 o;
uniform sampler2D uGn, uGm, uGf, uGk;
void main() {
  vec2 b = vec2(vP.x, -vP.z) - vec2(${CX}., ${CY}.); float en = max(abs(b.x), abs(b.y)), wn = 1. - smoothstep(57., 63., en), wm = 1. - smoothstep(392., 414., en), d = distance(vP, uEye);
  vec3 c = texture(uGf, b / 6656. + .5).rgb; if (wm > 0.) c = mix(c, texture(uGm, b / 832. + .5).rgb, wm); vec3 k = vec3(0., 1., .75); if (wn > 0.) { vec2 u = b / 128. + .5; c = mix(c, texture(uGn, u).rgb, wn); k = mix(k, texture(uGk, u).rgb, wn); }
  vec2 p = vP.xz; vec3 w1 = texture(uWear, p * .43).rgb, w2 = texture(uWear, p * 1.31 + .37).rgb, w3 = texture(uWear, p * .041).rgb, w4 = texture(uWear, p * 4.7).rgb;
  float zone = uZone.w * (1. - smoothstep(uZone.z * .86, uZone.z, distance(vP.xz, uZone.xy))) * smoothstep(34., 44., en); if (uZone.w > .5 && en < 60.) zone = max(zone, bald(vP.xz)); k.gb = mix(k.gb, vec2(1., .8), zone);
  vec3 tf = turfAt(p, smoothstep(.40, .60, w3.g)); float dry = smoothstep(.54, .76, texture(uWear, p * .021).b);
  // голая земля: комки, пыль, камешки
  float g = .5 * (w1.r + w2.g), g2 = w4.g; vec3 soil = mix(c, c * vec3(.147, .122, .095), g * .75) * (.50 + .52 * g2) * vec3(1., 1.03, 1.10); soil = mix(c * vec3(2.3, 2.05, 1.85) * (.62 + .55 * g2 + .25 * w1.g), soil, smoothstep(.035, .10, c.r));      // пашня: бурый чернозём, а не чёрная дыра
  // трава: у края тропы пятнами, гуще в глубине
  float rim = smoothstep(.03, .40, k.b); float lush = smoothstep(.0, .30, k.b * 4.5 + tf.b * .9 - 1.45 + (w2.r - .5) * .5) * max(wn, zone), near = 1. - smoothstep(10., 60., d), far = 1. - max(wn, zone); vec3 ga = grassTint(tf.g, dry) * (tf.r * mix(1.24, .60, near)) * (.86 + .28 * w1.b) * mix(1., mix(.40, 1., rim), near * wn) * mix(.72, 1.10, smoothstep(.34, .68, textureLod(uWear, p * .10, 3.).g)); soil *= 1. - .55 * smoothstep(.0, .22, k.b) * (.35 + .65 * near) * wn;
  float veg = smoothstep(.0, .05, c.g - c.r * .98) * (1. - smoothstep(.6, .9, c.b / max(c.g, .01))); vec3 det = mix(vec3(1.), vec3(tf.r * 1.9) * mix(vec3(1.), vec3(1.55, 1.42, .95), veg), .85 * far * (1. - .6 * smoothstep(60., 200., d)) * smoothstep(.02, .10, c.g - c.r * .72)); c = mix(soil * det, ga, lush);
  vec3 N = normalize(vN); float bs = .55 * (1. - smoothstep(10., 60., d)) * (1. - lush); N = normalize(N + vec3((w2.r - .5) + (w4.r - .5) * .8, 0., (w2.b - .5) + (w4.b - .5) * .8) * bs);
  float nl = max(dot(N, uSunDir), 0.); vec3 E = uSunCol * (nl * sunSoft(vP, vec3(0., 1., 0.))) + max(skyLight(N), 0.) * (k.g * mix(1., .72, lush));
  o = vec4(air(tone(c * E / PI), vP), 1.);
}`

const CROP_V = /* glsl */`
in vec3 position; in vec2 aK; out vec3 vP; out float vH; flat out int vK;
void main() { vP = position; vH = aK.y; vK = int(aK.x + .5); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`
const CROP_F = /* glsl */`
in vec3 vP; in float vH; flat in int vK; out vec4 o; uniform vec4 uZone;
void main() {
  if (uZone.w > .5 && distance(vP.xz, uZone.xy) < uZone.z * .96) discard;
  float d = distance(vP, uEye); vec3 w1 = texture(uWear, vP.xz * .31).rgb, w2 = texture(uWear, vP.xz * 1.7 + vP.y * .8).rgb, w4 = texture(uWear, vec2(vP.x + vP.z, vP.y * .12) * 3.1).rgb;
  vec3 a = vK == 1 ? vec3(.55, .285, .028) : vK == 2 ? vec3(.52, .49, .17) : vec3(.062, .148, .034), b = vK == 1 ? vec3(.72, .410, .050) : vK == 2 ? vec3(.68, .62, .27) : vec3(.105, .215, .050);
  vec3 c = mix(a, b, clamp(w1.g * .7 + w2.r * .8 - .25, 0., 1.)) * (.55 + .72 * w4.r) * mix(.24, 1., smoothstep(0., .95, vH)) * (.62 + .76 * texture(uWear, vP.xz * vec2(.83, .37)).r) * (.86 + .28 * texture(uWear, vP.xz * .045).b); float vis = sunSoft(vP + vec3(0., .25, 0.), vec3(0., 1., 0.));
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
    const o = { srgb: true, wrap: T.ClampToEdgeWrapping }; this.uniforms = { uGn: { value: tex(maps.near, o) }, uGm: { value: tex(maps.mid, o) }, uGf: { value: tex(maps.far, { ...o, wrap: T.MirroredRepeatWrapping }) }, uGk: { value: tex(maps.mask, { wrap: T.ClampToEdgeWrapping }) }, uZone: ZONE, uBald: BALD, uTurf: { value: tex(maps.turf, { aniso: 8 }) } }
    this.mesh = new T.Mesh(g, material(VERT, FRAG, { uniforms: this.uniforms })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50
  }

  grid (a, n, size, x, y) {
    const f = (n - 1) / size; let u = (x - CX + size / 2) * f; let v = (y - CY + size / 2) * f; u = Math.min(Math.max(u, 0), n - 1.001); v = Math.min(Math.max(v, 0), n - 1.001); const i = Math.floor(u); const j = Math.floor(v); u -= i; v -= j; const k = j * n + i
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + n] * (1 - u) + a[k + n + 1] * u) * v
  }

  // высота земли; z браузера: на юг
  height (x, z) { const y = -z; return Math.max(Math.abs(x - CX), Math.abs(y - CY)) < this.s / 2 - 0.5 ? this.grid(this.hn, this.n, this.s, x, y) : this.grid(this.hm, this.nm, this.sm, x, y) }

  // Тело хлебов: поверхность чуть ниже колосьев, к краю поля спускается до земли. Из неё торчат сами колосья.
  crops () {
    const [n, st] = this.pk.head.crop_grid; const k = this.pk.arr('crop'); const half = n * st / 2; const H = [0, 1.35, 0.8, 1.35]; const group = new T.Group(); const C = 55
    const steep = (i, j) => { const x = CX - half + i * st; const y = CY - half + j * st; const h = [this.height(x, -y), this.height(x + st, -y), this.height(x, -y - st), this.height(x + st, -y - st)]; return Math.max(...h) - Math.min(...h) > st * 0.7 }      // на обрыве хлеб не растёт
    const grow = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (k[j * n + i] && !steep(i, j)) grow[j * n + i] = k[j * n + i]
    const at = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? 0 : grow[j * n + i]; const mat = material(CROP_V, CROP_F, { uniforms: { uZone: ZONE } })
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

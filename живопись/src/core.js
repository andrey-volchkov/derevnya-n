// Основа: загрузка двора, земля, расстановка, тень, мазки, экранный проход. Сам вид задаёт painting.js
import * as T from 'three'
export { T }
const TYPES = { f4: Float32Array, i1: Int8Array, u1: Uint8Array, i2: Int16Array, u2: Uint16Array, u4: Uint32Array }
export class Pack {
  constructor (b, base, head) { this.b = b; this.base = base; this.head = head }
  has (k) { return k in this.head }
  arr (k) { const e = this.head[k]; return new TYPES[e.t](this.b, this.base + e.o, e.n * e.c) }
  at (k, norm, C = T.BufferAttribute) { const e = this.head[k]; return new C(this.arr(k), e.c, norm ?? e.norm ?? false) }
}
// все файлы идут через один счётчик: по нему прибывают лепестки на заставке
let all = 1; let got = 0; let tell = () => {}; export const watch = (bytes, f) => { all = bytes; tell = f }
const grab = async name => { const r = await fetch(`data/${name}?v=${__DATA__}`); if (!r.ok) throw new Error(`не загрузился файл ${name}`); return r.body.pipeThrough(new TransformStream({ transform (c, k) { got += c.length; tell(Math.min(got / all, .99)); k.enqueue(c) } })) }
export async function bin (name) { const b = await new Response((await grab(name)).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const n = new Uint32Array(b, 0, 1)[0]; return new Pack(b, 8 + n, JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n)))) }
export async function image (name) { return createImageBitmap(await new Response(await grab(name)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) }
export function tex (im, { wrap = T.RepeatWrapping, mips = true, aniso = 8, srgb = false } = {}) { const t = new T.Texture(im); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = wrap; t.flipY = false; t.generateMipmaps = mips; t.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t }
export function pixels (im, size) { const c = new OffscreenCanvas(size, size); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, size, size); return g.getImageData(0, 0, size, size).data }
export function data (a, w, h, format, type, filter = T.NearestFilter) { const t = new T.DataTexture(a, w, h, format, type); t.minFilter = t.magFilter = filter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; return t }

// ---------------------------------------------------------------- числа
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const h2 = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296 }
export function noise (x, y) { const i = Math.floor(x); const j = Math.floor(y); let u = x - i; let v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v }
export const fbm = (x, y, o = 3) => { let s = 0; let a = 1; let t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); t += a; a *= .5; x = x * 2.03 + 11.3; y = y * 2.03 + 7.7 } return s / t }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 })
export const V = (x, y, z) => new T.Vector3(x, y, z)
export const sunDir = (az, el) => { const a = az * Math.PI / 180; const e = el * Math.PI / 180; return V(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)) }      // азимут от севера по часовой

// ---------------------------------------------------------------- материал и его двойник для тени
export const U = { uEye: { value: V(0, 0, 0) }, uSun: { value: V(0, 1, 0) }, uTime: { value: 0 }, uPx: { value: .001 }, uSh: { value: null }, uShM: { value: new T.Matrix4() }, uShR: { value: new T.Vector2() } }
export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler2DArray;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uEye, uSun; uniform float uTime, uPx; uniform sampler2DShadow uSh; uniform mat4 uShM; uniform vec2 uShR;
#define sat(x) clamp(x, 0., 1.)
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(vec3(.04045), c)); }
vec3 toS(vec3 c) { c = sat(c); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(vec3(.0031308), c)); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h13(float p) { vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= .5; } return s / .97; }
vec3 rot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float sunAt(vec3 p) { vec3 q = (uShM * vec4(p, 1.)).xyz; vec2 e = abs(q.xy - .5); return max(e.x, e.y) < .499 ? texture(uSh, q) : 1.; }
float sunSoft(vec3 p, float r) { vec3 q = (uShM * vec4(p, 1.)).xyz; vec2 e = abs(q.xy - .5); if (max(e.x, e.y) > .495) return 1.; float s = 0.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) s += texture(uSh, vec3(q.xy + vec2(x, y) * uShR * r, q.z)); return s / 25.; }
const vec3 AV[8] = vec3[8](vec3(.239, .110, .037), vec3(.198, .158, .121), vec3(.848, .816, .750), vec3(.902), vec3(.914, .891, .849), vec3(.683, .650, .623), vec3(.383, .274, .104), vec3(.922));      // средние цвета фактур
`
export function mat (vert, frag, { uniforms = {}, defines = {}, side = T.DoubleSide, shadow = true, ...rest } = {}) {
  const make = d => new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...uniforms }, defines: { ...defines, ...d }, vertexShader: HEAD + vert, fragmentShader: HEAD + frag, side, ...rest }); const m = make({})
  if (shadow) { const d = make({ DEPTH: 1 }); d.fragmentShader = 'precision highp float; out vec4 o; void main() { o = vec4(1.); }'; d.alphaToCoverage = false; d.colorWrite = false; d.transparent = false; d.depthWrite = true; d.depthTest = true; m.userData.depth = d } return m
}
export function shadowMap (renderer, scene, box, size = 4096) {
  const d = new T.DepthTexture(size, size, T.UnsignedShortType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; const rt = new T.WebGLRenderTarget(size, size, { depthTexture: d, format: T.RedFormat, type: T.UnsignedByteType })
  const c = new T.OrthographicCamera(); const mid = box.getCenter(V(0, 0, 0)); c.position.copy(mid).addScaledVector(U.uSun.value, 200); c.up.set(0, 1, 0); c.lookAt(mid); c.updateMatrixWorld(); const inv = c.matrixWorld.clone().invert(); const b = new T.Box3()
  for (let i = 0; i < 8; i++) b.expandByPoint(V(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv)); c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = 1; c.far = -b.min.z; c.updateProjectionMatrix(); c.matrixWorldInverse.copy(inv)
  const swap = []; scene.traverse(o => { if (!o.isMesh) return; const k = !o.userData.noShadow && o.material.userData.depth; swap.push([o, o.material, o.visible]); if (k) o.material = k; else o.visible = false }); U.uSh.value = null; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(null); for (const [o, m, v] of swap) { o.material = m; o.visible = v }
  U.uSh.value = d; U.uShM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(inv); U.uShR.value.set(1 / (c.right - c.left), 1 / (c.top - c.bottom)); return rt
}

// ---------------------------------------------------------------- земля
export const CX = 2; export const CY = 8
export class Land {
  constructor (pk) {
    this.pk = pk; const H = pk.head.heights; this.n = H.near[1]; this.s = H.near[0]; this.hn = pk.arr('h_near'); this.nm = H.mid[1]; this.sm = H.mid[0]; this.hm = pk.arr('h_mid'); this.cn = pk.arr('cover_near'); this.cm = pk.arr('cover_mid')
    const n = this.n; const p = []; const idx = []; const hf = this.s / 2; const st = this.s / (n - 1); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push(CX - hf + i * st, this.hn[j * n + i], -(CY - hf + j * st))
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n) } const base = p.length / 3; const [na, nr] = pk.head.polar_dim; for (const v of pk.arr('polar')) p.push(v)
    for (let a = 0; a < na; a++) for (let j = 0; j < nr - 1; j++) { const A = base + a * nr + j; const B = base + ((a + 1) % na) * nr + j; idx.push(A, B, B + 1, A, B + 1, A + 1) }
    const g = this.geo = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1)); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i))
  }
  grid (a, n, size, x, y) { const f = (n - 1) / size; const u = clamp((x - CX + size / 2) * f, 0, n - 1.001); const v = clamp((y - CY + size / 2) * f, 0, n - 1.001); const i = Math.floor(u); const j = Math.floor(v); const s = u - i; const t = v - j; const k = j * n + i; return (a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + n] * (1 - s) + a[k + n + 1] * s) * t }
  height (x, z) { const y = -z; return Math.max(Math.abs(x - CX), Math.abs(y - CY)) < this.s / 2 - .5 ? this.grid(this.hn, this.n, this.s, x, y) : this.grid(this.hm, this.nm, this.sm, x, y) }
  normal (x, z, e = .8) { return V(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)).normalize() }
  // что растёт: густота 0..1, вид (0 трава, 1 рожь, 2 овёс, 3 конопля, 4.. прочее), высота 0..1
  cover (x, z) { const bx = x - CX; const by = -z - CY; const e = Math.max(Math.abs(bx), Math.abs(by)); let a; let k; if (e < 63.9) { a = this.cn; k = (Math.floor((by / 128 + .5) * 1024) * 1024 + Math.floor((bx / 128 + .5) * 1024)) * 4 } else if (e < 223) { a = this.cm; k = (Math.floor((by / 448 + .5) * 512) * 512 + Math.floor((bx / 448 + .5) * 512)) * 4 } else return [0, 9, 0]; return [Math.min(a[k] / 51, 1), Math.round(a[k + 1] / 25), a[k + 2] / 255] }
  // тело хлебов: ровная поверхность, к краю поля спускается до земли
  crops () {
    const [n, st] = this.pk.head.crop_grid; const k = this.pk.arr('crop'); const half = n * st / 2; const H = [0, 1.35, .8, 1.35]; const grow = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (k[j * n + i]) { const x = CX - half + i * st; const y = CY - half + j * st; const h = [this.height(x, -y), this.height(x + st, -y), this.height(x, -y - st), this.height(x + st, -y - st)]; if (Math.max(...h) - Math.min(...h) < st * .7) grow[j * n + i] = k[j * n + i] }
    const at = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? 0 : grow[j * n + i]; const p = []; const a = []; const idx = []; const id = new Map()
    const vert = (i, j, kind) => { const key = (j * (n + 1) + i) * 4 + kind; if (id.has(key)) return id.get(key); const x = CX - half + i * st; const y = CY - half + j * st; const full = at(i, j) === kind && at(i - 1, j) === kind && at(i, j - 1) === kind && at(i - 1, j - 1) === kind; let sum = 0; for (let b = -2; b < 2; b++) for (let c = -2; c < 2; c++) if (at(i + c, j + b) === kind) sum++; const h = full ? clamp((sum / 16 - .55) / .35) : 0; const q = p.length / 3; p.push(x, this.height(x, -y) + .02 + h * H[kind] * (.8 + .05 * Math.sin(i * 1.7 + j * 2.3)), -y); a.push(kind, h); id.set(key, q); return q }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = at(i, j); if (!v) continue; const A = vert(i, j, v); const B = vert(i + 1, j, v); const D = vert(i + 1, j + 1, v); const E = vert(i, j + 1, v); if ((i + j) & 1) idx.push(A, B, D, A, D, E); else idx.push(A, B, E, B, D, E) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aK', new T.BufferAttribute(new Float32Array(a), 2)); g.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1)); g.computeVertexNormals(); this.grow = grow; return g
  }
}

// ---------------------------------------------------------------- расстановка
export function place (r) { const m = new T.Matrix4().makeRotationY(r.rz || 0); const t = new T.Matrix4(); if (r.ry) m.multiply(t.makeRotationZ(-r.ry)); if (r.rx) m.multiply(t.makeRotationX(r.rx)); const s = r.sc || 1; m.multiply(t.makeScale(s * (r.sx || 1), s * (r.sz || 1), s)); m.setPosition(r.x, r.z, -r.y); return m }
export const geoOf = (pk, name, keys) => { const g = new T.BufferGeometry(); g.setAttribute('position', pk.at(name + '.p')); for (const [a, k, n] of keys) g.setAttribute(a, pk.at(name + '.' + k, n)); g.setIndex(pk.at(name + '.i')); return g }
export const SOLID = [['aN', 'n'], ['aC0', 'c0'], ['aC1', 'c1'], ['aK', 'k']]; export const PLANT = [['aN', 'n'], ['aC', 'c']]
export function many (geo, m, Ms, order = 10) { const i = new T.InstancedMesh(geo, m, Ms.length); Ms.forEach((M, k) => i.setMatrixAt(k, M)); i.frustumCulled = false; i.renderOrder = order; return i }
export function still (geo, m, M, order = 10) { const o = new T.Mesh(geo, m); o.matrixAutoUpdate = false; if (M) o.matrix.copy(M); o.frustumCulled = false; o.renderOrder = order; return o }
export const near = r => Math.hypot(r.x - 2, r.y - 2) < 34
// постройки и мелочи: что рядом, подробнее, что дальше, проще. detail сдвигает ступень
export function buildings (D, detail = 0, skip = /^$/, fine = /^$/) {
  const pick = n => ['izba', 'var', 'yard', 'plants', 'small'].map(k => D[k]).find(p => p.has(n + '.p')); const by = new Map()
  for (const r of D.rows) { if (r.tree || skip.test(r.m) || /^(sun|mallow|cabbage|pumpkin)$/.test(r.m)) continue; const m = r.m === 'fence' ? 'wattle' + r.v : r.m; const want = near(r) ? (fine.test(m) ? 0 : detail) : detail + 1; let n = null; for (const l of [want, want + 1, want - 1, 2, 1, 0]) if (l >= 0 && pick(`${m}.${l}`)) { n = `${m}.${l}`; break } if (!n) n = pick(m + (r.v ?? '')) ? m + (r.v ?? '') : null; if (!n) continue; if (!by.has(n)) by.set(n, []); by.get(n).push(place(r)) }
  return [...by].map(([n, Ms]) => ({ name: n, geo: geoOf(pick(n), n, SOLID), Ms }))
}
export function garden (D) { const by = new Map(); for (const r of D.rows) if (/^(sun|mallow|cabbage|pumpkin)$/.test(r.m)) { const n = r.m + r.v; if (!by.has(n)) by.set(n, []); by.get(n).push(place(r)) } return [...by].map(([n, Ms]) => ({ name: n, geo: geoOf(D.plants, n, PLANT), Ms })) }
export const straws = D => D.rows.map(r => { const pk = ['izba', 'var', 'yard'].map(k => D[k]).find(p => p.has(r.m + '.straw.p')); return pk && { r, pk, name: r.m + '.straw', M: place(r) } }).filter(Boolean)
export const trees = D => D.rows.filter(r => r.tree).map(r => ({ r, M: place(r) }))
export const chimneys = D => D.rows.filter(r => /^izba/.test(r.m)).map(r => V(-1.9, 7.5, -.55).applyMatrix4(place(r)))
export function blob (D, name) { const p = D.looks; const g = new T.BufferGeometry(); g.setAttribute('position', p.at(`blob.${name}.p`)); g.setAttribute('normal', p.at(`blob.${name}.n`, true)); g.setIndex(p.at(`blob.${name}.i`)); return g }
export function folk (D) { const p = D.looks; const g = new T.BufferGeometry(); g.setAttribute('position', p.at('folk.p')); g.setAttribute('aN', p.at('folk.n', true)); g.setAttribute('aC', p.at('folk.c', true)); g.setAttribute('aAt', p.at('folk.at')); g.setIndex(p.at('folk.i')); const P = g.attributes.position; const A = g.attributes.aAt; if (!folk.done) { for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + D.land.height(A.getX(i), -A.getY(i))); folk.done = true } return g }

// ---------------------------------------------------------------- много мелких полосок одним вызовом: мазки, травинки, шерстинки
export class Dabs {
  constructor () { this.p = []; this.d = []; this.n = []; this.c = [] }
  add (x, y, z, dx, dy, dz, nx, ny, nz, len, wid, c, rnd, ao = 1) { this.p.push(x, y, z, rnd); this.d.push(dx, dy, dz, len); this.n.push(nx, ny, nz, wid); this.c.push(c[0], c[1], c[2], ao) }
  mesh (material, order = 20, quad = QUAD) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', quad.p); g.setIndex(quad.i); for (const [k, a] of [['iP', this.p], ['iD', this.d], ['iN', this.n], ['iC', this.c]]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = this.p.length / 4; const m = new T.Mesh(g, material); m.frustumCulled = false; m.renderOrder = order; return m }
}
// участки мазков: рядом сеткой, дальше секторами. Внутри участка порядок случайный, поэтому прореживать можно с конца
export function tiles (d, material, order) {
  const by = new Map(); const n = d.p.length / 4; for (let i = 0; i < n; i++) { const x = d.p[i * 4] - 2; const z = d.p[i * 4 + 2] + 4; const R = Math.hypot(x, z); const k = R < 40 ? `${Math.floor(x / 20)} ${Math.floor(z / 20)}` : `${R < 115 ? 'a' : 'b'}${Math.floor((Math.atan2(z, x) / Math.PI + 1) * 6)}`; if (!by.has(k)) by.set(k, []); by.get(k).push(i) }
  const out = []; const rnd = rng(3); for (const L of by.values()) {
    for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]] } const box = new T.Box3(); let far = 0; for (const i of L) { box.expandByPoint(V(d.p[i * 4], d.p[i * 4 + 1], d.p[i * 4 + 2])); far = Math.max(far, d.d[i * 4 + 3]) }
    const cut = a => { const r = new Float32Array(L.length * 4); L.forEach((i, k) => { for (let j = 0; j < 4; j++) r[k * 4 + j] = a[i * 4 + j] }); return new T.InstancedBufferAttribute(r, 4) }
    const g = inst({ iP: cut(d.p), iD: cut(d.d), iN: cut(d.n), iC: cut(d.c) }, QUAD, L.length); g.boundingSphere = box.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += far * 1.5; const m = new T.Mesh(g, material); m.renderOrder = order; m.userData.full = L.length; out.push(m)
  } return out
}
// шар вокруг предмета из мазков, чтобы не рисовать его, когда он за кадром
export function ball (g, a, k, pad) { const b = new T.Box3(); for (let i = 0; i < a.length; i += 21) b.expandByPoint(V(a[i] * k, a[i + 1] * k, a[i + 2] * k)); g.boundingSphere = b.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += pad; return g }
export const QUAD = { p: new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3), i: new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1) }
export function inst (geo, quad, count) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', quad.p); g.setIndex(quad.i); for (const [k, a] of Object.entries(geo)) g.setAttribute(k, a); g.instanceCount = count; return g }

// ---------------------------------------------------------------- экранный проход
const TRI = new T.BufferGeometry(); TRI.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const flatCam = new T.Camera()
export class Pass { constructor (frag, uniforms) { this.m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...uniforms }, vertexShader: 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: HEAD + 'in vec2 vUv; out vec4 o;' + frag, depthTest: false, depthWrite: false }); this.u = this.m.uniforms; this.s = new T.Scene(); const q = new T.Mesh(TRI, this.m); q.frustumCulled = false; this.s.add(q) } run (renderer, to = null) { renderer.setRenderTarget(to); renderer.render(this.s, flatCam); renderer.setRenderTarget(null) } }
export function full (frag, uniforms, order) { const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, uInv: { value: new T.Matrix4() }, ...uniforms }, depthWrite: false, vertexShader: HEAD + 'in vec3 position; uniform mat4 uInv; out vec3 vD; void main() { vec4 a = uInv * vec4(position.xy, 1., 1.); vD = a.xyz / a.w - uEye; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: HEAD + 'in vec3 vD; out vec4 o;' + frag }); const s = new T.Mesh(TRI, m); s.frustumCulled = false; s.renderOrder = order; s.userData.noShadow = true; s.onBeforeRender = (r, sc, cam) => { m.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); m.uniformsNeedUpdate = true }; return s }
export const target = (w, h, samples = 4, depth = true) => new T.WebGLRenderTarget(w, h, { samples, format: T.RGBAFormat, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...(depth ? { depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) } : {}) })

export function layers (px, n, size) { const t = new T.DataArrayTexture(new Uint8Array(px.buffer), size, size, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t }

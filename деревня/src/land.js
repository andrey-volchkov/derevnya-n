// Земля: рельеф, что где растёт, вода. Подробный квадрат вокруг деревни и дальняя земля до горизонта.
import { T, V, clamp, data, tex, still } from './core.js'

const N = 513; const M = 257

export class Land {
  constructor (pk) {
    const L = pk.head.land; this.cx = L.cx; this.cy = L.cy; this.half = L.size / 2; this.far = L.far / 2; this.step = L.far / (M - 1); this.water = pk.head.water; this.pond = pk.head.pond
    const metres = (a, k) => { const o = new Float32Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] / k; return o }; this.hn = metres(pk.arr('h_near'), 100); this.hf = metres(pk.arr('h_far'), 50); this.cn = pk.arr('cover_near'); this.cf = pk.arr('cover_far')
  }

  grid (a, n, u, v) { u = clamp(u, 0, n - 1.001); v = clamp(v, 0, n - 1.001); const i = Math.floor(u); const j = Math.floor(v); const s = u - i; const t = v - j; const k = j * n + i; return (a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + n] * (1 - s) + a[k + n + 1] * s) * t }
  height (x, z) { const u = x - this.cx; const v = -z - this.cy; return Math.max(Math.abs(u), Math.abs(v)) < this.half - 1 ? this.grid(this.hn, N, u + this.half, v + this.half) : this.grid(this.hf, M, (u + this.far) / this.step, (v + this.far) / this.step) }
  // густота 0..1, вид (0 трава, 1 рожь ... 9 грядка, 10 вода), рост в метрах, вытоптанность или направление борозды
  cover (x, z) { const u = x - this.cx; const v = -z - this.cy; const near = Math.max(Math.abs(u), Math.abs(v)) < this.half; const h = near ? this.half : this.far; const a = near ? this.cn : this.cf; const i = clamp(Math.floor((u / h * 0.5 + 0.5) * 1024), 0, 1023); const j = clamp(Math.floor((v / h * 0.5 + 0.5) * 1024), 0, 1023); const k = (j * 1024 + i) * 4; return [a[k] / 255, Math.round(a[k + 1] / 16), a[k + 2] / 255 * 2.65, a[k + 3] / 255] }
  // лёд: пруд и ручей в овраге становятся ровной землёй, вровень с водой
  freeze () { const ice = this.water + 0.02; for (const h of [this.hn, this.hf]) for (let i = 0; i < h.length; i++) if (h[i] < ice) h[i] = ice; this.ice = true }
  // скошенные полосы: [[x, y от, y до, ширина], ...] в метрах карты, рожь в них становится жнивьём. now: косим на глазах, когда всё уже нарисовано
  mow (rows, now = false) { const k = this.half / 512; for (const [x, y0, y1, w] of rows) for (let y = y0; y < y1; y += k) for (let u = x - w / 2; u < x + w / 2; u += k) { const i = (Math.floor((y - this.cy + this.half) / k) * 1024 + Math.floor((u - this.cx + this.half) / k)) * 4 + 1; if (Math.round(this.cn[i] / 16) === 1) this.cn[i] = 112 } if (now) this.crops.needsUpdate = true }
  // плешь, на которой по карте ничего не растёт и ничего не стоит: зарастает той же травой, что вокруг. r: докуда, метров
  sow (x, y, r) { const k = this.half / 512; const at = (a, b) => (Math.floor((b - this.cy + this.half) / k) * 1024 + Math.floor((a - this.cx + this.half) / k)) * 4; for (let v = -r; v <= r; v += k) for (let u = -r; u <= r; u += k) { const d = Math.hypot(u, v); const q = at(x + u, y + v); if (d > r || d < 0.01 || this.cn[q] > 100 || Math.round(this.cn[q + 1] / 16)) continue; const w = at(x + u / d * (2 * r - d * 0.6), y + v / d * (2 * r - d * 0.6)); const from = this.cn[w] > 100 && Math.round(this.cn[w + 1] / 16) === 0; this.cn[q] = from ? this.cn[w] : 170; if (from) this.cn[q + 2] = this.cn[w + 2] } }
  // место под вещью: на карте x, y прямоугольник hu на hv, повёрнутый на a. Трава в нём вытоптана, по краю короче; left: какая доля остаётся
  trample (x, y, hu, hv, a, left = 0) {
    const k = this.half / 512; const c = Math.cos(a); const s = Math.sin(a); const r = Math.hypot(hu, hv) + 1; for (let j = Math.floor((y - r - this.cy + this.half) / k); j <= (y + r - this.cy + this.half) / k; j++) for (let i = Math.floor((x - r - this.cx + this.half) / k); i <= (x + r - this.cx + this.half) / k; i++) {
      if (i < 0 || j < 0 || i > 1023 || j > 1023) continue; const dx = this.cx - this.half + (i + 0.5) * k - x; const dy = this.cy - this.half + (j + 0.5) * k - y; const out = Math.max(Math.abs(dx * c + dy * s) - hu, Math.abs(-dx * s + dy * c) - hv); if (out > 0.9) continue; const q = (j * 1024 + i) * 4; const kind = Math.round(this.cn[q + 1] / 16); if (kind === 10) continue
      const f = out <= 0 ? left : left + (1 - left) * (0.35 + 0.65 * clamp(out / 0.9)); this.cn[q] *= f; if (kind === 0) this.cn[q + 2] *= 0.45 + 0.55 * f }
  }
  // земля под вещами темнее и голая: рисуем её на той же картинке, по которой красятся мазки. spots: [x, y, hu, hv, a, сила, цвет, если не обычный]
  soil (image, spots, colour = this.ice ? '178,168,148' : '112,88,60') {
    const w = image.width; const o = document.createElement('canvas'); o.width = o.height = w; const g = o.getContext('2d'); g.drawImage(image, 0, 0); const k = w / 2 / this.half
    for (const [x, y, hu, hv, a, force, own] of spots) { g.save(); g.translate((x - this.cx + this.half) * k, (y - this.cy + this.half) * k); g.rotate(a); g.scale(hu * 1.5 * k, hv * 1.5 * k); const d = g.createRadialGradient(0, 0, 0, 0, 0, 1); d.addColorStop(0, `rgba(${own || colour},${force})`); d.addColorStop(0.6, `rgba(${own || colour},${force * 0.8})`); d.addColorStop(1, `rgba(${own || colour},0)`); g.fillStyle = d; g.fillRect(-1, -1, 2, 2); g.restore() }
    return o
  }
  low (x0, z0, s) { let a = 1e9; let b = -1e9; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const h = this.height(x0 + s * i / 4, z0 + s * j / 4); if (h < a) a = h; if (h > b) b = h } return [a - 0.6, b + 1.4] }

  // высота и наклон для видеокарты
  relief (h, n, step) {
    const o = new Uint16Array(n * n * 4); const f = T.DataUtils.toHalfFloat; const at = (i, j) => h[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)]
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const nx = (at(i - 1, j) - at(i + 1, j)) / (2 * step); const nz = (at(i, j + 1) - at(i, j - 1)) / (2 * step); const l = 1 / Math.hypot(nx, 1, nz); const k = (j * n + i) * 4; o[k] = f(h[j * n + i]); o[k + 1] = f(nx * l); o[k + 2] = f(nz * l); o[k + 3] = f(1) }
    return data(o, n, n, { type: T.HalfFloatType, filter: T.LinearFilter })
  }

  uniforms (near, far, rich, green) {
    return { uHn: { value: this.relief(this.hn, N, 1) }, uHf: { value: this.relief(this.hf, M, this.step) }, uCn: { value: this.crops = data(this.cn, 1024, 1024) }, uCf: { value: data(this.cf, 1024, 1024) }, uGn: { value: tex(near, { wrap: T.ClampToEdgeWrapping }) }, uGf: { value: tex(far, { wrap: T.ClampToEdgeWrapping }) }, uLand: { value: new T.Vector4(this.cx, this.cy, this.half, this.far) }, uWater: { value: this.water }, uRich: { value: rich }, uGreen: { value: V(...green) } }
  }

  // земля для показа: подробный квадрат кусками по 128 метров и дальняя земля, которая под ним чуть утоплена. rest: отдать кадр посреди счёта
  async meshes (material, err = 0.08, rest = async () => {}) {
    const P = 128; const parts = Array.from({ length: 16 }, () => []); const id = new Int32Array(N * N).fill(-1); const pos = []; const vert = (x, y) => { const k = y * N + x; if (id[k] < 0) { id[k] = pos.length / 3; pos.push(this.cx - this.half + x, this.hn[k], -(this.cy - this.half + y)) } return id[k] }
    await sparse(this.hn, N, err, P, rest, (ax, ay, bx, by, cx, cy) => parts[Math.min(3, Math.floor((ay + by + cy) / 3 / P)) * 4 + Math.min(3, Math.floor((ax + bx + cx) / 3 / P))].push(vert(ax, ay), vert(bx, by), vert(cx, cy)))
    const p = new T.BufferAttribute(new Float32Array(pos), 3); const out = []
    for (const I of parts) { const g = new T.BufferGeometry(); g.setAttribute('position', p); g.setIndex(new T.BufferAttribute(new Uint32Array(I), 1)); const b = new T.Box3(); const v = V(0, 0, 0); for (const i of I) b.expandByPoint(v.fromArray(pos, i * 3)); g.boundingSphere = b.getBoundingSphere(new T.Sphere()); const o = still(g, material, 60); o.frustumCulled = true; out.push(o) }
    const edge = this.half - 5; const u = i => -this.far + i * this.step; const H = this.hf.slice(); const inside = (i, j) => Math.max(Math.abs(u(i)), Math.abs(u(j))) < edge; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) if (inside(i, j)) H[j * M + i] -= 2.5
    const fp = []; const fi = []; const fid = new Int32Array(M * M).fill(-1); const at = (i, j) => { const k = j * M + i; if (fid[k] < 0) { fid[k] = fp.length / 3; fp.push(this.cx + u(i), H[k], -(this.cy + u(j))) } return fid[k] }
    await rest(); await sparse(H, M, 0.3, 32, rest, (ax, ay, bx, by, cx, cy) => { if (inside(ax, ay) && inside(bx, by) && inside(cx, cy)) return; fi.push(at(ax, ay), at(bx, by), at(cx, cy)) }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(fp), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(fi), 1)); out.push(still(g, material, 61))
    this.count = [parts.reduce((a, b) => a + b.length / 3, 0), fi.length / 3]; return out
  }
}

// сетка из квадрата высот: где ровно, треугольники крупные, где овраг и берег, мелкие. Ошибка не больше err метров, сторона не длиннее most
async function sparse (H, n, err, most, rest, put) {
  const s = n - 1; const E = new Float32Array(n * n); const all = s * s * 2 - 2; const parents = all - s * s
  for (let q = all - 1; q >= 0; q--) { // от мелких треугольников к крупным: сколько теряем, если не делить дальше
    if (q % 12e4 === 0) await rest()
    let id = q + 2; let ax = 0; let ay = 0; let bx = 0; let by = 0; let cx = 0; let cy = 0; if (id & 1) bx = by = cx = s; else ax = ay = cy = s
    while ((id >>= 1) > 1) { const mx = ax + bx >> 1; const my = ay + by >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy } else { ax = bx; ay = by; bx = cx; by = cy } cx = mx; cy = my }
    const k = (ay + by >> 1) * n + (ax + bx >> 1); let e = Math.max(E[k], Math.abs((H[ay * n + ax] + H[by * n + bx]) / 2 - H[k])); if (q < parents) e = Math.max(e, E[(ay + cy >> 1) * n + (ax + cx >> 1)], E[(by + cy >> 1) * n + (bx + cx >> 1)]); E[k] = e
  }
  const walk = (ax, ay, bx, by, cx, cy) => { const mx = ax + bx >> 1; const my = ay + by >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && (E[my * n + mx] > err || Math.max(Math.abs(ax - bx), Math.abs(ay - by)) > most)) { walk(cx, cy, ax, ay, mx, my); walk(bx, by, cx, cy, mx, my) } else put(ax, ay, bx, by, cx, cy) }
  walk(0, 0, s, s, s, 0); await rest(); walk(s, s, 0, 0, 0, s)
}

// чтение земли в шейдере: b — место на карте
export const LAND = /* glsl */`
uniform sampler2D uHn, uHf, uCn, uCf, uGn, uGf; uniform vec4 uLand; uniform float uWater, uRich; uniform vec3 uGreen;
// лёд на пруду: серее снега, а где не замело, в нём тускло видно небо. c: уже освещённая краска, a: сама краска, P: место, j: разнобой
vec3 icy(vec3 c, vec3 a, vec3 P, vec2 j) {
  if (uSnow < .5) return c; float ice = 1. - smoothstep(.04, .12, abs(P.y - uWater - .02)); if (ice < .01) return c; float bare = ice * (1. - smoothstep(.42, .74, a.g)); c = mix(c, vec3(dot(c, vec3(.25, .45, .30))) * vec3(.93, 1.03, 1.20), ice * .70);
  vec3 E = normalize(uEye - P), m = reflect(-E, normalize(vec3((j.x - .5) * .08, 1., (j.y - .5) * .08))); return mix(c, dome(vec3(m.x, abs(m.y), m.z)), bare * (.30 + .50 * pow(1. - sat(E.y), 3.))); }
vec2 onMap(vec2 w) { return vec2(w.x, -w.y) - uLand.xy; }
float rim(vec2 b) { return max(abs(b.x), abs(b.y)); }
vec4 relief(vec2 w) { vec2 b = onMap(w); return rim(b) < uLand.z - 1. ? textureLod(uHn, (b + uLand.z + .5) / 513., 0.) : textureLod(uHf, ((b + uLand.w) / (uLand.w / 128.) + .5) / 257., 0.); }
vec3 slope(vec4 r) { return vec3(r.y, sqrt(max(1. - r.y * r.y - r.z * r.z, .01)), r.z); }
vec4 cover(vec2 w) { vec2 b = onMap(w); return rim(b) < uLand.z ? textureLod(uCn, b / uLand.z * .5 + .5, 0.) : textureLod(uCf, b / uLand.w * .5 + .5, 0.); }
vec3 mapLod(vec2 w, float l) { vec2 b = onMap(w); return toLin(rim(b) < uLand.z ? textureLod(uGn, b / uLand.z * .5 + .5, l).rgb : textureLod(uGf, b / uLand.w * .5 + .5, max(l - 2.8, 0.)).rgb); }
vec3 tune(vec3 c) { float g = dot(c, vec3(.3, .6, .1)); c = max(mix(vec3(g), c, uRich), 0.); float gr = sat((c.g - c.r) / max(c.g, .001) * 5. + .55); return c * mix(uEarth, uGreen, gr); }
`
// мягкая карта цвета, только для закраски точки
export const SOFT = /* glsl */`vec3 mapSoft(vec2 w, float bias) { vec2 b = onMap(w); vec3 f = texture(uGf, b / uLand.w * .5 + .5, bias - 1.).rgb, n = texture(uGn, b / uLand.z * .5 + .5, bias).rgb; return toLin(mix(f, n, 1. - smoothstep(uLand.z - 14., uLand.z - 3., rim(b)))); }`

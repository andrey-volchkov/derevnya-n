// Что шевелит ветер: бельё на верёвках, половики на плетнях, крылья мельниц. Где что висит и какие мельницы крутятся: LIFE в melochi.js, по годам.
import { T, U, V, lin, mat, mirror, rng, still } from './core.js'

const TO = 'out vec3 vP, vN, vC; out vec2 vU; out float vA, vK; '
// ткань: верх держится на верёвке, низ ходит. aN.w где порыв, position.w насколько точка свободна
const CLOTH_V = TO + /* glsl */`uniform vec3 uWind; in vec4 position, aN, aC; void main() { float w = position.w, f = aN.w, gust = .45 + .35 * sin(uTime * .53 + position.x * .06) + .30 * sin(uTime * 1.27 + position.z * .09), sway = gust * (.75 + .25 * sin(uTime * 2.3 + f)) , a = uTime * 5.2 + f * 1.7 - w * 3.4; vec3 N = aN.xyz; float s = dot(N, uWind) < 0. ? -1. : 1.;
  vP = position.xyz + uWind * w * (.62 * sway) + N * w * .075 * sin(a) * (.4 + gust); vP.y += w * w * .20 * sway * sway; vN = normalize(N + vec3(0., 1., 0.) * s * .45 * w * sway + cross(N, vec3(0., 1., 0.)) * .32 * cos(a) * w + vec3(0., 1., 0.) * .20 * cos(a) * w); vC = toLin(aC.rgb); vA = aC.a; vU = vec2(0.); vK = 0.; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`
const SHIFT = V(0.88, 0, 0.47).normalize()      // куда дует: туда же сносит дым и облака

/** строки и столбцы ткани складываются в одну сетку на всю деревню, рисуется она за один раз */
export class Wash {
  constructor (land, { lines = [], rugs = [] }, fence) { this.p = []; this.n = []; this.c = []; this.i = []; this.land = land; const r = rng(17); lines.forEach((q, k) => this.line(q, k, r)); rugs.forEach((q, k) => this.rug(q, k, r, fence)) }
  // лоскут: nu полос вдоль верёвки, rows: на сколько частей сверху вниз (число или сами границы, чтобы кайма была ровной). at(u, v) место, free(v) насколько свободен, tone(u, v) краска клетки
  patch (nu, rows, at, free, tone, f, N) {
    const V_ = Array.isArray(rows) ? rows : Array.from({ length: rows + 1 }, (_, j) => j / rows); const dot = (u, v, c) => { this.p.push(...at(u, v), free(v)); this.n.push(...(typeof N === 'function' ? N(u, v) : N), f + u * 1.6); this.c.push(...c, 1 - 0.12 * v) }
    for (let j = 1; j < V_.length; j++) { const [v0, v1] = [V_[j - 1], V_[j]]; let last = null; for (let i = 0; i < nu; i++) { const c = tone((i + 0.5) / nu, (v0 + v1) / 2); if (!last || c.some((q, k) => q !== last[k])) { dot(i / nu, v0, c); dot(i / nu, v1, c) } last = c; dot((i + 1) / nu, v0, c); dot((i + 1) / nu, v1, c); const n = this.p.length / 4; this.i.push(n - 4, n - 3, n - 1, n - 4, n - 1, n - 2) } } }
  /** верёвка от from до to, на ней вещи по порядку; bare: столбы и верёвка уже стоят в самой деревне */
  line ({ from, to, h = 1.95, items, bare }, k, r) {
    const L = Math.hypot(to[0] - from[0], to[1] - from[1]); const dx = (to[0] - from[0]) / L; const dz = -(to[1] - from[1]) / L; const N = [-dz, 0, dx]; const y0 = this.land.height(from[0], -from[1]) + h; const y1 = this.land.height(to[0], -to[1]) + h; const on = s => { const q = s / L; return [from[0] + dx * s, y0 + (y1 - y0) * q - 0.16 * Math.sin(Math.PI * q), -from[1] + dz * s] }; const wood = lin('#8d8272'); const hemp = lin('#a3947a')
    const put = (s, down, out = 0) => { const [x, y, z] = on(s); return [x + N[0] * out, y - down, z + N[2] * out] }
    if (!bare) for (const s of [0, L]) { const [x, , z] = on(s); const g = this.land.height(x, z); this.patch(6, 1, (u, v) => { const a = u * Math.PI * 2; return [x + Math.cos(a) * 0.05, g + v * (h + 0.12), z + Math.sin(a) * 0.05] }, () => 0, () => wood, 0, u => [Math.cos(u * Math.PI * 2), 0, Math.sin(u * Math.PI * 2)]) }
    this.patch(12, 1, (u, v) => put(u * L, (v - 0.5) * 0.022), () => 0, () => hemp, 0, N)
    let s = 0.35 + 0.2 * r(); const each = (L - 0.7 - items.reduce((a, q) => a + WIDE[q[0]] * (q[2] || 1), 0)) / Math.max(1, items.length); items.forEach(([kind, color, size = 1], i) => { const w = WIDE[kind] * size; THINGS[kind](this, s, w, size, lin(color), (a, d, o) => put(a, d, o), k * 7 + i * 2.3, N, r); s += w + Math.max(0.06, each * (0.7 + 0.6 * r())) }) }
  /** половик через плетень: at место на карте, найдём там ближайшее звено */
  rug ({ at: [x, y], tones, w = 0.62, long = 0.62 }, k, r, fence) {
    let best = null; for (const [fx, fy, fz, rz, , len] of fence) { const c = Math.cos(rz); const s = Math.sin(rz); const u = Math.min(len - 0.4, Math.max(0.4, (x - fx) * c + (y - fy) * s)); const d = Math.hypot(fx + c * u - x, fy + s * u - y); if (!best || d < best.d) best = { d, x: fx + c * u, z: -(fy + s * u), c, s } } if (!best || best.d > 3) { console.warn('Нет плетня для половика:', x, y); return }
    const top = this.land.height(best.x, best.z) + 1.32; const N = [best.s, 0, best.c]; const list = tones.map(lin); this.patch(3, 12, (u, v) => { const q = v * 2 - 1; const a = (u - 0.5) * w; const e = Math.abs(q); return [best.x + best.c * a + N[0] * 0.10 * Math.sign(q) * Math.min(1, e * 6), top - Math.max(0, e - 0.08) * long * (q > 0 ? 1.15 : 0.9), best.z - best.s * a + N[2] * 0.10 * Math.sign(q) * Math.min(1, e * 6)] }, v => Math.max(0, Math.abs(v * 2 - 1) - 0.4) * 0.22, (u, v) => list[Math.floor(v * 11.99) % list.length], k * 3, (u, v) => { const q = v * 2 - 1; return Math.abs(q) < 0.12 ? [0, 1, 0] : [N[0] * Math.sign(q), 0.15, N[2] * Math.sign(q)] }) }
  geometry () { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 4)); g.setAttribute('aN', new T.BufferAttribute(new Float32Array(this.n), 4)); g.setAttribute('aC', new T.BufferAttribute(new Float32Array(this.c.map((v, i) => i % 4 === 3 ? v : toS(v))), 4)); g.setIndex(this.i); return g }
  /** frag: чем красим стены; shade: краска для тени */
  meshes (frag, shade) { if (!this.i.length) return null; const g = this.geometry(); const u = { uWind: { value: SHIFT } }; return { main: still(g, mat(CLOTH_V, frag, { uniforms: u }), 11), shade: still(g, shade(CLOTH_V, { uniforms: u }), 11), glass: still(g, mirror(CLOTH_V, frag, { uniforms: u }), 11) } }
}
const toS = v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055
const WIDE = { prostynya: 1.5, rubaha: 0.98, porty: 0.62, yubka: 0.9, rushnik: 0.4, holst: 0.8 }; const RED = lin('#b02a20'); const CREAM = lin('#dcc48c')
const free = h => v => v ** 1.15 * h
// вещи: где начинается на верёвке, ширина, размер, краска
const THINGS = {
  prostynya (q, s, w, k, c, put, f, N) { q.patch(6, 6, (u, v) => put(s + u * w, v * 1.25 * k, 0.05 * Math.sin(u * 13 + f) * v), free(1.15), () => c, f, N) },
  holst (q, s, w, k, c, put, f, N) { q.patch(4, [0, 0.2, 0.4, 0.6, 0.75, 0.93, 1], (u, v) => put(s + u * w, v * 1.5 * k, 0.04 * Math.sin(u * 9 + f) * v), free(1.3), (u, v) => v > 0.93 ? RED : c, f, N) },
  // рубаха висит за плечи, рукава вниз в стороны
  rubaha (q, s, w, k, c, put, f, N) { const trim = c[0] > 2.5 * c[1] ? CREAM : RED; const a = s + w * 0.2; const b = w * 0.6; q.patch(3, [0, 0.13, 0.35, 0.6, 0.8, 0.94, 1], (u, v) => put(a + u * b + (u - 0.5) * 0.10 * v, v * 0.92 * k), free(0.85), (u, v) => v > 0.94 || (v < 0.13 && Math.abs(u - 0.5) < 0.2) ? trim : c, f, N); for (const e of [-1, 1]) q.patch(1, [0, 0.45, 0.88, 1], (u, v) => { const t = put(a + (e > 0 ? b : 0) + e * (0.02 + v * 0.20 * k) - e * u * 0.17 * k, 0.01 + v * 0.46 * k + (1 - u) * 0.03, 0.02); return t }, free(0.5), (u, v) => v > 0.88 ? trim : c, f + e, N) },
  porty (q, s, w, k, c, put, f, N) { q.patch(2, 1, (u, v) => put(s + u * w, v * 0.22 * k), free(0.2), () => c, f, N); for (const e of [0, 1]) q.patch(1, 4, (u, v) => put(s + (e ? w * 0.54 : 0) + u * w * 0.46 + (e ? 0.05 : -0.05) * v, (0.22 + v * 0.72) * k, 0.03 * (e ? 1 : -1) * v), v => 0.2 + v * 0.7, () => c, f + e * 2, N) },
  yubka (q, s, w, k, c, put, f, N) { q.patch(6, [0, 0.25, 0.5, 0.74, 0.81, 0.88, 0.94], (u, v) => put(s + w * 0.5 + (u - 0.5) * w * (0.55 + 0.5 * v), v * 0.88 * k, 0.05 * Math.sin(u * 19) * v), free(0.85), (u, v) => v > 0.88 || (v > 0.74 && v < 0.81) ? CREAM : c, f, N) },
  rushnik (q, s, w, k, c, put, f, N) { q.patch(2, [0, 0.25, 0.5, 0.7, 0.78, 0.82, 0.93, 1], (u, v) => put(s + u * w, v * 1.2 * k), free(1), (u, v) => (v > 0.7 && v < 0.78) || (v > 0.82 && v < 0.93) ? RED : c, f, N) }
}

// ---------------------------------------------------------------- крылья мельниц
const SAIL_V = TO + /* glsl */`uniform vec3 uHub, uAxis; uniform vec4 uBody; uniform float uTurn; in vec4 position, aN, aC; in vec2 aU; vec3 spin(vec3 d) { float c = cos(uTurn), s = sin(uTurn); return d * c + cross(uAxis, d) * s + uAxis * dot(uAxis, d) * (1. - c); }
void main() { vP = uHub + spin(position.xyz * uBody.w + uBody.xyz - uHub); vN = spin(aN.xyz); vC = toLin(aC.rgb); vA = aC.a; vU = aU * .002; vK = position.w * 32.767; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`

/** вынуть из готовой постройки грани, у которых все точки подходят под test(x, y, z) в метрах мира. Их номера возвращаются, в самой постройке (и в её списках для дали) они схлопываются в точку */
export function cut (g, { at, solid: { half, mid, n } }, test) {
  const p = g.attributes.position; const ix = g.index.array; const hit = new Uint8Array(p.count); for (let i = 0; i < p.count; i++) hit[i] = test(p.getX(i) * half + mid[0] + at[0], p.getY(i) * half + mid[1] + at[1], p.getZ(i) * half + mid[2] + at[2]) ? 1 : 0
  const out = []; for (let k = 0; k < ix.length; k += 3) if (hit[ix[k]] && hit[ix[k + 1]] && hit[ix[k + 2]]) { if (k < n[0] * 3) out.push(ix[k], ix[k + 1], ix[k + 2]); ix[k] = ix[k + 1] = ix[k + 2] = 0 } return out }

/** крылья одной мельницы. at, face, size: как она стоит (из карты), turns: оборотов в минуту */
export class Sails {
  constructor (g, o, { at: [x, y], face, size = 1, turns = 5 }, land, frag) {
    const c = Math.cos(face); const s = Math.sin(face); const y0 = land.height(x, -y); const local = (X, Y, Z) => { const e = (X - x) / size; const n = (-Z - y) / size; return [e * c + n * s, -e * s + n * c, (Y - y0) / size] }      // поперёк, вглубь, вверх
    const ids = cut(g, o, (X, Y, Z) => { const [, v, h] = local(X, Y, Z); return v < -2.78 && v > -3.08 && h > 1.2 }); this.n = ids.length / 3; if (!this.n) { console.warn('Не нашлись крылья мельницы', o.id); return }
    const q = new T.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); q.setIndex(ids); this.u = { uHub: { value: V(x + s * 2.95 * size, y0 + 7.35 * size, -(y - c * 2.95 * size)) }, uAxis: { value: V(s, 0, c) }, uBody: { value: new T.Vector4(...o.solid.mid.map((v, i) => v + o.at[i]), o.solid.half) }, uTurn: { value: 0 } }; this.pace = turns / 60 * Math.PI * 2
    q.boundingSphere = new T.Sphere(this.u.uHub.value.clone(), 6.6 * size); this.main = still(q, mat(SAIL_V, frag, { uniforms: this.u }), 10); this.main.frustumCulled = true; this.glass = still(q, mirror(SAIL_V, frag, { uniforms: this.u }), 10) }
  // ветер неровный: крылья то чуть быстрее, то чуть медленнее, но никогда не назад
  turn (t) { if (this.u) this.u.uTurn.value = (this.pace * (t + 1.6 * Math.sin(t * 0.21) + 0.7 * Math.sin(t * 0.47))) % (Math.PI * 2) }
}

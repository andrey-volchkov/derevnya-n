// Зима на одной вещи, выбор 1886 года (listy86.js): после ответа камера уходит к пню, столбу или ведру, и год проходит на них. Деревня в это время меняется за кадром.
// Здесь то, из чего такая зима складывается: снег вокруг вещи (Pokrov), вода в ведре (Voda), лужа на дороге (Luzha) и ход камеры (track). Снежные шапки это обычные вещи (podvizh.js), они растут по высоте. Сами вещи: prep/veshchi.py, «1886 год: вещи, на которых проходит зима».
//   const snow = new Pokrov(app, { at: [x, y], r: 5, deep: 0.2, drifts: [[dx, dy, высота, радиус]], stem: [толщина, высота] })
//   yield * snow.fill()                // посчитать: порциями, по кадрам
//   snow.lie(0.7)                      // сколько снега лежит, от 0 до 1. Одеяло целиком поднимается из земли, поэтому снег ложится пятнами, а тает от краёв к сугробу
//   snow.gone()
import { DAB_F, DAB_V, Dabs, LAY, T, U, V, lin, mat, rng, smooth, still } from './core.js'

const FIRN = ['#dfe7f1', '#ccd8e8', '#edf2f8', '#d6e0ed'].map(lin); const DOWN = 0.42
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
const noise = (x, y) => { const i = Math.floor(x); const j = Math.floor(y); let u = x - i; let v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v }

// тень самой вещи на снегу: столбик толщиной uStem.z и высотой до uStem.w. Общая тень деревни считается один раз и про эту вещь не знает
const STEM = /* glsl */`uniform vec4 uStem; float stem(vec3 p) { float s = length(uSun.xz); if (uStem.z < .001 || s < .01) return 1.; vec2 d = uStem.xy - p.xz, u = uSun.xz / s; float t = dot(d, u); if (t < -uStem.z) return 1.; float o = abs(dot(d, vec2(-u.y, u.x))), y = p.y + max(t, 0.) * uSun.y / s, w = .015 + .045 * max(t, 0.); return 1. - .9 * smoothstep(uStem.z + w, uStem.z - w, o) * smoothstep(uStem.w + w, uStem.w - w, y); }`
const BED_V = 'in vec3 position, aN; in float aH; uniform float uLift; out vec3 vP, vN; out float vH; void main() { vP = position + vec3(0., uLift, 0.); vN = aN; vH = aH + uLift; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }'
const BED_F = STEM + /* glsl */`in vec3 vP, vN; in float vH; out vec4 o; void main() { if (vH < .002) discard; vec3 k = texture(uDaub, vP.xz / 1.5).rgb; vec3 n = normalize(vN); float vis = sunSoft(vP + n * .06, .05) * cloud(vP.xz) * stem(vP); o = vec4(paint(vec3(.80, .85, .93) * (.95 + .08 * k.r), n, vis, .95, mix(vec2(.5), k.rb, .35), vP), 1.); }`
const FIRN_V = DAB_V + STEM + /* glsl */`uniform sampler2D uSet; uniform float uLift;
void main() { int i = dabId(); ivec2 t = ivec2((i & 255) * 4, i >> 8); vec4 iP = texelFetch(uSet, t, 0), iD = texelFetch(uSet, t + ivec2(1, 0), 0), iN = texelFetch(uSet, t + ivec2(2, 0), 0), iC = texelFetch(uSet, t + ivec2(3, 0), 0); float h = iC.a + uLift, g = smoothstep(.0, .045, h); if (g < .05) { none(); return; }
  vec3 A = iP.xyz + vec3(0., uLift, 0.), N = normalize(iN.xyz), r = h13(iP.w * 531.7 + 3.); float vis = sunSoft(A + N * .06, .05) * cloud(A.xz) * stem(A); vC = vec4(paint(iC.rgb * 1.08, N, vis, .95, mix(vec2(.5), r.xy, .30), A), 0.); put(dabCorner(), A, normalize(iD.xyz), N, iD.w * g, iN.w * g, 0., .003 + .010 * r.z, r.z, vec3(0.)); }`

const wipe = m => { m.removeFromParent(); if (m.geometry.index && m.userData.own !== true) m.geometry.index = null; m.geometry.dispose(); m.material.dispose() }

export class Pokrov {
  constructor (app, { at: [cx, cy], r = 5, deep = 0.2, drifts = [], stem = [0, 0], wind = 0.4, seed = 1, many = 15000 }) {
    const { land } = app; this.app = app; const rand = rng(seed * 97 + 5); this.k = -1
    const top = (x, y) => { const q = Math.hypot(x, y) / r; let h = deep * (0.62 + 0.75 * noise(x * 0.55 + seed, y * 0.55) + 0.22 * noise(x * 1.9, y * 1.9 + seed)); for (const [a, b, c, w, e = w] of drifts) { const ca = Math.cos(wind); const sa = Math.sin(wind); const u = (x - a) * ca + (y - b) * sa; const v = -(x - a) * sa + (y - b) * ca; h += c * Math.exp(-(u * u / (w * w) + v * v / (e * e))) } const f = smooth(0.62, 1, q); return h * (1 - f) - 0.10 * f }
    this.top = (x, y) => top(x - cx, y - cy); const high = (x, y) => land.height(cx + x, -(cy + y)) + top(x, y); const nrm = (x, y, e = 0.07) => { const a = high(x - e, y) - high(x + e, y); const b = high(x, y - e) - high(x, y + e); const l = 1 / Math.hypot(a, 2 * e, b); return [a * l, 2 * e * l, -b * l] }
    // считается порциями, по одной за кадр, пока камера едет: сразу всё это десятая доля секунды, и картинка бы дёрнулась
    const me = this; this.meshes = []; const lift = this.lift = { value: -DOWN }; this.fill = function * () {
    // сетка: к середине гуще, там стоит камера
    const M = 64; const pos = []; const nor = []; const hs = []; const ix = []; const bend = t => r * Math.sign(t) * (0.35 * Math.abs(t) + 0.65 * t * t); for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const x = bend(i / M * 2 - 1); const y = bend(j / M * 2 - 1); const h = top(x, y); pos.push(cx + x, land.height(cx + x, -(cy + y)) + h, -(cy + y)); nor.push(...nrm(x, y)); hs.push(h); if (i < M && j < M) { const k = j * (M + 1) + i; ix.push(k, k + 1, k + M + 2, k, k + M + 2, k + M + 1) } if (!i && j % 16 === 15) yield }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aN', new T.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aH', new T.BufferAttribute(new Float32Array(hs), 1)); g.setIndex(ix)
    const shadow = { value: new T.Vector4(cx, -cy, stem[0], land.height(cx, -cy) + stem[1]) }; const u = { uLift: lift, uStem: shadow }
    const d = new Dabs(); for (let i = 0; i < many; i++) { if (i % 1500 === 1499) yield; const q = r * 0.98 * rand() ** 0.85; const a = rand() * 6.2832; const x = q * Math.cos(a); const y = q * Math.sin(a); const h = top(x, y); if (h < 0) continue; const n = nrm(x, y); const f = 0.55 + 0.75 * q / 2.2; const w = wind + (noise(x * 0.8 + 9, y * 0.8) - 0.5) * 1.7 + (rand() - 0.5) * 0.5; const X = V(Math.cos(w), 0, -Math.sin(w)); X.y = -(X.x * n[0] + X.z * n[2]) / n[1]; X.normalize(); d.add(cx + x, land.height(cx + x, -(cy + y)) + h, -(cy + y), X.x, X.y, X.z, ...n, 0.082 * f * (0.7 + 0.6 * rand()), 0.020 * f * (0.8 + 0.4 * rand()), FIRN[Math.floor(rand() * 4)], rand(), h) }
    yield; me.meshes = [still(g, mat(BED_V, BED_F, { uniforms: u }), 15), ...d.tiles(t => mat(FIRN_V, DAB_F, { ...LAY, uniforms: { uSet: { value: t }, ...u } }), 29, () => 0)]; me.meshes[0].userData.own = true; for (const m of me.meshes) { m.frustumCulled = false; m.visible = false; app.scene.add(m) }
    }
  }
  lie (k) { if (k === this.k) return; this.k = k; this.lift.value = -DOWN * (1 - k); for (const m of this.meshes) m.visible = k > 0.002 }
  gone () { for (const m of this.meshes) { m.material.uniforms.uSet?.value.dispose(); wipe(m) } }
}

// ---------------------------------------------------------------- вода в ведре: небо, круги, потом лёд
const VODA_V = 'in vec3 position; uniform vec4 uAt; out vec3 vP; out vec2 vQ; void main() { vQ = position.xz; vP = uAt.xyz + position * uAt.w; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }'
const VODA_F = /* glsl */`uniform vec4 uRing; uniform float uIce; in vec3 vP; in vec2 vQ; out vec4 o; void main() {
  vec3 E = normalize(vP - uEye), k = texture(uDaub, vP.xz / .32).rgb; vec2 w = vP.xz * 26. + uTime * vec2(.5, .3); vec2 s = (vec2(vn(w), vn(w + 17.)) - .5) * .05; float t = uTime - uRing.z; vec2 d = vQ - uRing.xy; float l = max(length(d), .001); if (t > 0. && t < 6.) { float a = exp(-t * .75) * smoothstep(t * .55, t * .55 - .25, l) * smoothstep(0., .1, t); s += d / l * cos(l * 34. - t * 17.) * a * .22; }
  vec3 n = normalize(vec3(s.x * (1. - uIce), 1., s.y * (1. - uIce))), R = reflect(E, n); R.y = max(abs(R.y), .02); float f = mix(.30, 1., pow(1. - sat(-E.y), 3.)), rim = smoothstep(1.02, .80, length(vQ)); vec3 c = mix(paint(vec3(.050, .055, .050), vec3(0., 1., 0.), 1., .6, k.rb, vP), dome(R) * (.88 + .16 * k.g), f) * mix(.45, 1., rim);
  float crack = smoothstep(.030, .0, abs(vn(vQ * 2.3 + 4.) - .5)) * .35; vec3 ice = paint(mix(vec3(.42, .52, .60), vec3(.70, .78, .85), smoothstep(.35, .7, vn(vQ * 3.1) * .7 + k.r * .3)) + crack, vec3(0., 1., 0.), 1., .9, mix(vec2(.5), k.rb, .5), vP); o = vec4(mix(c, mix(ice, dome(R), .18), uIce), 1.); }`
export class Voda {
  constructor (app, r) { const g = new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2); this.u = { uAt: { value: new T.Vector4(0, 0, 0, r) }, uRing: { value: new T.Vector4(0, 0, -99, 0) }, uIce: { value: 0 } }; this.m = still(g, mat(VODA_V, VODA_F, { uniforms: this.u }), 27); this.m.userData.own = true; app.scene.add(this.m) }
  put (p) { const a = this.u.uAt.value; a.set(p.x, p.y, p.z, a.w) }
  /** что-то упало в воду: x и z от середины, в долях радиуса */
  drop (x, z) { this.u.uRing.value.set(x, z, U.uTime.value, 0) }
  gone () { wipe(this.m) }
}

// ---------------------------------------------------------------- лужа на дороге: небо в ней. Лежит по земле, в оттепель растёт, весной подсыхает
const LUZHA_V = 'in vec3 position; in vec2 aQ; out vec3 vP; out vec2 vQ; void main() { vP = position; vQ = aQ; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
const LUZHA_F = /* glsl */`uniform float uWet, uSeed; in vec3 vP; in vec2 vQ; out vec4 o; void main() {
  vec2 z = vQ * 2. + uSeed; float r = length(vQ) + (vn(z) - .5) * .95 + (vn(vP.xz * 4.5) - .5) * .30 + (1. - uWet) * 1.2, px = max(fwidth(r), .001); if (r > 1. + px || uWet < .01) discard; vec3 E = normalize(vP - uEye), k = daub(vP.xz * 2.2, distance(vP, uEye)); vec2 w = vP.xz * vec2(5., 3.) + uTime * vec2(.22, .15);
  vec3 n = normalize(vec3((vn(w) - .5) * .06, 1., (vn(w + 31.) - .5) * .06)), R = reflect(E, n); R.y = max(abs(R.y), .03); float f = mix(.55, 1., pow(1. - sat(-E.y), 2.)); vec3 mud = paint(vec3(.075, .055, .042), vec3(0., 1., 0.), sunAt(vP + vec3(0., .3, 0.)), .9, k.rb, vP); vec3 c = mix(mud, dome(R) * (.80 + .18 * k.g), f * smoothstep(1., .91, r + (k.r - .5) * .10)); o = vec4(c, sat((1. - r) / px + .5)); }`
export class Luzha {
  constructor (app, { at: [x, y], a, b, deg = 0, seed = 3 }) {
    const { land } = app; const t = deg * Math.PI / 180; const pos = []; const uv = []; const ix = []; const M = 14
    for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const u = (i / M * 2 - 1) * 1.5; const v = (j / M * 2 - 1) * 1.5; const X = x + u * a * Math.cos(t) - v * b * Math.sin(t); const Y = y + u * a * Math.sin(t) + v * b * Math.cos(t); pos.push(X, land.height(X, -Y) + 0.125, -Y); uv.push(u, v); if (i < M && j < M) { const k = j * (M + 1) + i; ix.push(k, k + 1, k + M + 2, k, k + M + 2, k + M + 1) } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aQ', new T.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); this.u = { uWet: { value: 0 }, uSeed: { value: seed } }; this.m = still(g, mat(LUZHA_V, LUZHA_F, { uniforms: this.u, alphaToCoverage: true }), 27); this.m.userData.own = true; app.scene.add(this.m)
  }
  wet (k) { this.u.uWet.value = k; this.m.visible = k > 0.01 }
  gone () { wipe(this.m) }
}

// ---------------------------------------------------------------- камера: несколько стоянок [откуда, куда, объектив], k: между какими сейчас. Поворот ведём углами, поэтому он ровный и вблизи, и вдали
const angles = d => [Math.atan2(d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))]
export const track = shots => {
  const S = shots.map(([p, t, f]) => { const d = t.clone().sub(p); const [az, el] = angles(d); return { p, az, el, f, l: d.length() } }); const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
  return k => { const i = Math.min(Math.floor(k), S.length - 2); const u = k - i; const [a, b] = [S[i], S[i + 1]]; const az = a.az + turn(a.az, b.az) * u; const el = a.el + (b.el - a.el) * u; const l = a.l + (b.l - a.l) * u; const p = a.p.clone().lerp(b.p, u); return [p, V(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(l).add(p), a.f + (b.f - a.f) * u] }
}
/** программы для видеокарты заранее, пока зритель думает */
export const samples = () => { const u = { uLift: { value: 0 }, uStem: { value: new T.Vector4() } }; const g = new T.PlaneGeometry(1, 1); return [mat(BED_V, BED_F, { uniforms: u }), mat(FIRN_V, DAB_F, { ...LAY, uniforms: { uSet: { value: null }, ...u } }), mat(VODA_V, VODA_F, { uniforms: { uAt: { value: new T.Vector4() }, uRing: { value: new T.Vector4() }, uIce: { value: 0 } } }), mat(LUZHA_V, LUZHA_F, { uniforms: { uWet: { value: 0 }, uSeed: { value: 0 } }, alphaToCoverage: true })].map(m => still(g, m)) }

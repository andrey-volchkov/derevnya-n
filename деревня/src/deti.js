// Дети в пруду, день августа 1898 года: беззаботное лето видно и слышно издали. Из воды торчат только головы и плечи в белых рубахах, до них от камеры почти сорок метров, так что лиц не видно.
// Кто-то хлопает по воде, остальных окатывает; по воде расходятся круги. К вечеру (snop.js) пруд пустеет. Смех и плеск: deti в ../звук/1898.json, громкость ведёт prazdnik.js.
//   const d = new Deti(app); d.show(true)
import { DAB_F, DAB_V, LAY, T, mat, mirror, quads, rng, still } from './core.js'
import { SOLID_F } from './village.js'

const KIDS = [[6.2, -84.6, 140, 0], [8.0, -85.6, 268, 0.37], [7.6, -82.8, 200, 0.61], [3.6, -82.2, 95, 0.83], [10.6, -82.4, 235, 0.18]]      // x, y, куда лицом (азимут), свой черёд
const DROPS = 44; const WAVES = 2; const ARC = 14; const EACH = DROPS + WAVES * ARC
// общее у тела и брызг: где ребёнок и когда хлопает. Хлопают не каждый раз
const KID = /* glsl */`uniform vec4 uKid[${KIDS.length}]; uniform float uLevel;
vec4 beat(int i) { float t = uTime * (.42 + .05 * float(i)) + uKid[i].w * 7.; return vec4(fract(t), floor(t), step(.35, h13(floor(t) * 3.1 + float(i) * 17.).x), 0.); }
vec3 spot(int i) { vec4 K = uKid[i]; float w = float(i); return vec3(K.x + .45 * sin(uTime * .21 + w * 2.), uLevel + .035 * sin(uTime * 2.3 + w * 1.7), K.y + .35 * cos(uTime * .17 + w)); }
void face(int i, out vec3 F, out vec3 L) { float y = uKid[i].z + .35 * sin(uTime * .5 + float(i) * 2.); F = vec3(sin(y), 0., -cos(y)); L = vec3(cos(y), 0., sin(y)); }
`
const KID_V = KID + /* glsl */`in vec4 position, aN, aC; out vec3 vP, vN, vC; out vec2 vU; out float vA, vK;
void main() { int i = int(position.w); vec3 B = spot(i), F, L, P, n; face(i, F, L); vec4 b = beat(i); float up = smoothstep(.62, .96, b.x), hit = 1. - smoothstep(.0, .30, b.x), on_ = step(.35, h13((b.y + (b.x > .5 ? 1. : 0.)) * 3.1 + float(i) * 17.).x);
  B.y += .10 * up * on_ - .06 * hit * on_; if (aN.w == 0.) { P = B + L * position.x + F * (position.z + .10 * hit * on_ * position.y) + vec3(0., position.y, 0.); n = L * aN.x + F * aN.z + vec3(0., aN.y, 0.); }
  else { float s = sign(aN.w), t = abs(aN.w) - 1.; vec3 S = B + L * (.13 * s) + vec3(0., .22, 0.), H = B + L * s * (.34 + .06 * sin(uTime * 1.6 + s)) + F * (.26 + .18 * hit * on_) + vec3(0., .03 + .05 * sin(uTime * 2. + s * 1.4) + .72 * up * on_, 0.); vec3 D = normalize(H - S), X = normalize(cross(D, vec3(.01, 1., .02))), Y = cross(X, D); n = X * cos(position.x) + Y * sin(position.x); P = mix(S, H, t) + n * position.y; }
  vP = P; vN = n; vC = toLin(aC.rgb); vA = aC.a; vU = vec2(0.); vK = 0.; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`
const SPLASH_V = DAB_V + KID + /* glsl */`void main() { int q = dabId(), i = q / ${EACH}, j = q % ${EACH}; vec3 r = h13(float(q) * 1.37 + 3.1), B = spot(i), F, L; face(i, F, L); vec4 b = beat(i);
  if (j < ${DROPS}) { if (b.z < .5) { none(); return; } vec3 z = h13(float(q) * .71 + b.y * 5.3); float t = b.x * 2.3 - .10 * z.x; if (t < 0.) { none(); return; } vec3 v = F * (.3 + 1.5 * z.y) + L * (z.z - .5) * 1.7 + vec3(0., .7 + 2.3 * z.x * z.x + .4 * z.y, 0.), A = B + F * .42 + L * (r.x - .5) * .7 + v * t + vec3(0., .02 - 3.4 * t * t, 0.); if (A.y < uLevel) { none(); return; }
    float s = (.018 + .030 * r.y * r.y) * (1. - .3 * t); vC = vec4(paint(vec3(.66, .68, .74), normalize(vec3(0., .5, 0.) + uSun), 1., 1., vec2(.5, .8), A), .05); put(dabCorner(), A, normalize(v + vec3(0., -6.8 * t, .01)), vec3(0., 0., 1.), s * 1.5, s, 1., 0., r.z, vec3(0.)); return; }
  int k = (j - ${DROPS}) / ${ARC}; float m = float((j - ${DROPS}) % ${ARC}), t = fract(uTime * .30 + float(k) * .5 + uKid[i].w), a = (m + .5 * r.x) / ${ARC}. * 6.2832, R = .38 + 1.7 * t; if (r.y > 1.15 - .7 * t) { none(); return; } vec3 O = vec3(sin(a), 0., -cos(a)), A = vec3(B.x, uLevel + .035, B.z) + O * R, E = normalize(uEye - A), M = reflect(-E, normalize(vec3(0., 1., 0.) + O * .22 * (1. - t))); M.y = abs(M.y) + .05;
  vC = vec4(dome(normalize(M)) * 1.12, .05); put(dabCorner(), A, vec3(cos(a), 0., sin(a)), vec3(0., 1., 0.), R * .26, .075 * (1. - t), 0., .02, r.z, vec3(0.)); }`

function heads () {
  const p = []; const n = []; const c = []; const ix = []; const r = rng(5)
  const body = (who, rows, seg = 9) => { const from = p.length / 4; rows.forEach(([h, a, b, col], j) => { const [h0, a0] = rows[Math.max(0, j - 1)]; const [h1, a1] = rows[Math.min(rows.length - 1, j + 1)]; const s = Math.hypot(h1 - h0, a1 - a0) || 1; for (let i = 0; i < seg; i++) { const q = i / seg * Math.PI * 2; p.push(Math.cos(q) * a, h, Math.sin(q) * b, who); n.push(Math.cos(q) * (h1 - h0) / s, -(a1 - a0) / s, Math.sin(q) * (h1 - h0) / s, 0); c.push(...col, 1) } if (j) for (let i = 0; i < seg; i++) { const u = from + (j - 1) * seg; const k = (i + 1) % seg; ix.push(u + i, u + k, u + seg + k, u + i, u + seg + k, u + seg + i) } }) }
  const arm = (who, side, white, skin) => { const from = p.length / 4; [[0, 0.055], [0.5, 0.052], [0.52, 0.032], [1, 0.03]].forEach(([t, w], j) => { for (let i = 0; i < 6; i++) { p.push(i / 6 * Math.PI * 2, w, 0, who); n.push(0, 0, 0, side * (1 + t)); c.push(...(j > 1 ? skin : white), 1) } if (j) for (let i = 0; i < 6; i++) { const u = from + (j - 1) * 6; const k = (i + 1) % 6; ix.push(u + i, u + k, u + 6 + k, u + i, u + 6 + k, u + 6 + i) } }) }
  const hex = q => { const v = parseInt(q.slice(1), 16); return [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255] }
  const HAIR = ['#d8b06a', '#5a3d28', '#e2c48a', '#8a5a34', '#c49a58']; const skin = hex('#d29a74')
  KIDS.forEach((_, i) => { const white = hex(['#f1eadc', '#e6dccb'][i % 2]); const hair = hex(HAIR[i]); const k = 0.94 + 0.14 * r(); body(i, [[-0.45, 0.15, 0.11, white], [0, 0.155, 0.11, white], [0.20, 0.165, 0.10, white], [0.275, 0.10, 0.075, white], [0.29, 0.045, 0.045, skin], [0.33, 0.045, 0.045, skin], [0.36, 0.08, 0.085, skin], [0.44, 0.095, 0.105, skin], [0.47, 0.105, 0.115, hair], [0.55, 0.085, 0.095, hair], [0.59, 0.01, 0.01, hair]].map(([h, ...q]) => [h * k, ...q])); for (const s of [-1, 1]) arm(i, s, white, skin) })
  const g = new T.BufferGeometry(); const set = (k, a) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), 4)); set('position', p); set('aN', n); set('aC', c); g.setIndex(ix); return g
}

export class Deti {
  constructor (app) {
    const { land } = app; const u = { uKid: { value: KIDS.map(([x, y, az, own]) => new T.Vector4(x, -y, az * Math.PI / 180, own)) }, uLevel: { value: land.water } }; const g = heads(); const s = quads(KIDS.length * EACH); const wet = mat(SPLASH_V, DAB_F, { ...LAY, uniforms: u })
    this.meshes = [still(g, mat(KID_V, SOLID_F, { uniforms: u }), 13), still(s, wet, 63)]; this.wet = [still(g, mirror(KID_V, SOLID_F, { uniforms: u }), 13)]; app.scene.add(...this.meshes); app.view.glass.add(...this.wet)
  }
  show (on) { if (on === this.on) return; this.on = on; for (const m of [...this.meshes, ...this.wet]) m.visible = on }
}

// Праздник последнего снопа, вечер августа 1898 года. Придумал Андрей 28 декабря 2026: «какой-нибудь праздник, хороводы, вечером костёр». Людей вблизи показывать нельзя, поэтому костёр горит на том берегу пруда, а хоровод виден тёмными фигурками против огня.
// Начинается после ответа (snop.js). Год должен быть беззаботным, затишьем перед бурей, но вслух об этом ни слова: костёр понемногу оседает, на горизонте беззвучно вспыхивают зарницы, кузнечики на миг смолкают, а хоровод ходит как ходил.
//   const p = new Prazdnik(app); await p.ready(); p.light(true); p.step(dt)      // шаг нужен каждый кадр, и пока не горит: он же ведёт звуки
import { DAB_F, DAB_V, LAY, T, U, clamp, mat, mirror, programs, quads, rng, smooth, still } from './core.js'
import { Fires } from './ogon.js'
import { SOLID_F } from './village.js'

export const FIRE = [-6.5, -47.5]                   // где костёр, метры карты: луг над прудом, до плетней и дворов больше десяти метров
const N = 18; const RING = 4.5; const PACE = 0.10      // сколько человек в кругу, радиус, радиан в секунду
const SPARKS = 90; const TONGUES = 5; const DABS = 34      // искры; языки пламени и мазков в каждом

// Фигуры свои: издали, против огня. Сарафан до земли, поэтому шага не видно, хоровод плывёт. Руки соседей сходятся в одной точке, её считает видеокарта.
// position.w номер в кругу; aN.w: 0 тело, иначе рука: знак сторона, величина 1 + доля пути от плеча до ладони; тогда position.x угол вокруг руки, position.y её толщина
const DANCE_V = /* glsl */`uniform vec4 uCircle; uniform float uTurn, uHigh, uLand[32]; in vec4 position, aN, aC; out vec3 vP, vN, vC; out vec2 vU; out float vA, vK;
float land(float a) { float k = fract(a / 6.28318) * 32.; int i = int(k); return mix(uLand[i & 31], uLand[(i + 1) & 31], fract(k)); }
vec3 on(float a, float r) { return vec3(uCircle.x + sin(a) * r, land(a), uCircle.z - cos(a) * r); }
void main() {
  float i = position.w, st = 6.28318 / ${N}., a = uTurn + i * st, R = uCircle.w + .10 * sin(i * 2.4), beat = uTime * 5.2 + i * 1.7; vec3 B = on(a, R); B.y += .022 * abs(sin(beat));
  // лицом в круг и чуть по ходу
  float y = a + 3.14159 + .62 + .10 * sin(uTime * .9 + i * 2.1); vec3 F = vec3(sin(y), 0., -cos(y)), L = vec3(cos(y), 0., sin(y)); float lean = .035 * sin(beat * .5);
  vec3 P, n;
  // кто сидит и стоит вокруг, брёвна: место уже посчитано, чуть качаются в такт
  if (aN.w > 8.) { float up = max(position.y - uLand[0], 0.); P = vec3(uCircle.x, 0., uCircle.z) + position.xyz + vec3(1., 0., .4) * (aN.w - 9.) * up * up * .012 * sin(uTime * 2.6 + position.w * 2.); n = aN.xyz; }
  else if (aN.w == 0.) { vec3 q = position.xyz; q.x += q.y * lean; float sway = q.y < .9 ? (.9 - q.y) * .07 * sin(beat * .5 + 1.) : 0.; P = B + L * (q.x + sway) + F * q.z + vec3(0., q.y, 0.); n = L * aN.x + F * aN.z + vec3(0., aN.y, 0.); }
  else { float s = sign(aN.w), t = abs(aN.w) - 1., b = a + s * st * .5; vec3 S = B + L * (.165 * (dot(L, on(b, R) - B) > 0. ? 1. : -1.) + 1.34 * lean) + vec3(0., 1.33, 0.), H = on(b, R - .05); H.y += mix(.98, 1.58, uHigh) + .05 * sin(beat * .5 + s); vec3 D = normalize(H - S), X = normalize(cross(D, vec3(0., 1., 0.))), Y = cross(X, D); n = X * cos(position.x) + Y * sin(position.x); P = mix(S, H, t) - vec3(0., .10 * sin(t * 3.14159), 0.) + n * position.y; }
  vP = P; vN = n; vC = toLin(aC.rgb); vA = aC.a; vU = vec2(0.); vK = 0.; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`

// искры: высоко, медленно, гаснут по одной
const SPARK_V = DAB_V + /* glsl */`uniform vec4 uHeart; void main() { int i = dabId(); vec3 r = h13(float(i) * 1.91 + 2.3), z; float pace = .10 + .10 * r.y, t = fract(r.x + uTime * pace), life = floor(r.x + uTime * pace); z = h13(r.z * 57. + life * 4.1); if (uHeart.w < .02 || z.z > uHeart.w || t > .35 + .65 * z.x) { none(); return; }
  float w = .5 + 2.6 * t; vec3 A = uHeart.xyz + vec3((z.x - .5) * w + 2.2 * t * t + .30 * sin(uTime * 1.7 + z.y * 20. + t * 9.) * t, 1.2 + 8.5 * t * (.55 + .6 * z.y), (z.y - .5) * w + 1.1 * t * t); float blink = .6 + .4 * sin(uTime * 17. + r.z * 40.), d = distance(A, uEye), s = max(.030, 1.15 * uPx * d) * (1. - .5 * t);
  vC = vec4(mix(vec3(1.25, .86, .36), vec3(1.25, .34, .02), t) * (.75 + .25 * blink), .06); put(dabCorner(), A, normalize(vec3(.3, 1., .1)), vec3(0., 0., 1.), s * 1.7, s, 1., .02, r.z, vec3(0.)); }`
const SPARK_F = 'in vec2 vUv; in vec4 vC; in float vT, vS; out vec4 o; void main() { vec2 q = fract(vUv * vec2(4., 14.6666)) * 2. - 1.; float a = 1. - dot(q, q); if (a < .05) discard; o = vec4(vC.rgb * smoothstep(.0, .8, a), 0.); }'
const GLOW = { depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }      // светится, а не закрашивает

// пламя большого костра: языки поднимаются по очереди, светлое только у самых дров, выше рыжее и красное. Мелкому огню из ogon.js такой рост не под силу: он расплывается жёлтым пятном
const FLAME_V = DAB_V + /* glsl */`uniform vec4 uHeart; void main() { int i = dabId(), f = i / ${DABS}; float k = uHeart.w; if (k < .02) { none(); return; } vec3 g = h13(float(f) * 7.7 + 1.3), r = h13(float(i) * 1.37 + 3.1); float pace = .80 + .45 * r.y, t = fract(r.x + uTime * pace), life = floor(r.x + uTime * pace); vec3 z = h13(r.z * 91. + life * 3.7);
  float a = float(f) * 1.257 + .5, lick = .62 + .38 * sin(uTime * (2.1 + g.x) + g.y * 6.3) * sin(uTime * (3.7 + g.z) + g.x * 6.3), tall = (f == 0 ? 3.5 : 1.5 + 1.2 * g.x) * (.7 + .3 * lick) * (.30 + .70 * k), out_ = f == 0 ? 0. : .52, thin = (1. - t) * (.6 + .4 * k); vec3 c0 = uHeart.xyz + vec3(sin(a), 0., cos(a)) * out_ * (1. - .75 * t);
  float sway = (.16 * sin(uTime * 3.1 + float(f) * 2.4 - t * 4.) + .20) * t * t * tall * .5, q = z.x * 6.2832, m = sqrt(z.y) * .34 * thin; vec3 A = c0 + vec3(sin(q) * m + sway, .10 + t * tall, cos(q) * m); float len = .52 * (1. - .45 * t) * (.7 + .6 * z.z) * (.6 + .4 * k), wid = .15 * (1. - .6 * t) * (.8 + .5 * r.z);
  vec3 c = mix(mix(vec3(1., .84, .44), vec3(1., .52, .13), smoothstep(.02, .30, t + .25 * (z.y - .4))), vec3(.84, .20, .04), smoothstep(.34, .85, t + .2 * (z.z - .5))); if (t > .72 + .28 * z.z) { none(); return; }
  vC = vec4(c, .06); put(dabCorner(), A, normalize(vec3(sway * .8 - sin(q) * .25 * (1. - t), 1., .1)), vec3(0., 0., 1.), len, wid, 1., .02, r.z, vec3(0.)); }`

const WEAR = [['#a8332a', '#efe6d4', '#e8b848'], ['#38558c', '#f2ead8', '#c23a2c'], ['#b5552c', '#efe2c8', '#f3ecdd'], ['#6d2b4c', '#f2ead8', '#e2b24a'], ['#2f6a5c', '#efe6d4', '#d8502f'], ['#c04a34', '#f4eddc', '#f3ecdd'], ['#4a4f8a', '#efe2c8', '#e6bd55']]
/** восемнадцать фигур в кругу и те, кто смотрит, одной сеткой. ground: высота земли в стольких метрах от костра на восток и на юг */
function circle (ground) {
  const p = []; const n = []; const c = []; const ix = []; const r = rng(11)
  // тело вращения: rows [[высота, полуширина, полутолщина, краска]], у каждой фигуры свои рост и полнота
  const body = (who, rows, tall, seg = 10, at = [0, 0]) => { const from = p.length / 4; rows.forEach(([h, a, b, col, ao = 1], j) => { const [h0, a0] = rows[Math.max(0, j - 1)]; const [h1, a1] = rows[Math.min(rows.length - 1, j + 1)]; const s = Math.hypot(h1 - h0, a1 - a0) || 1; for (let i = 0; i < seg; i++) { const q = i / seg * Math.PI * 2; p.push(at[0] + Math.cos(q) * a, h * tall, at[1] + Math.sin(q) * b, who); n.push(Math.cos(q) * (h1 - h0) / s, -(a1 - a0) / s, Math.sin(q) * (h1 - h0) / s, 0); c.push(...col, ao) } if (j) for (let i = 0; i < seg; i++) { const u = from + (j - 1) * seg; const k = (i + 1) % seg; ix.push(u + i, u + k, u + seg + k, u + i, u + seg + k, u + seg + i) } }) }
  const arm = (who, side, white, skin) => { const from = p.length / 4; const T_ = [[0, 0.085], [0.25, 0.095], [0.6, 0.085], [0.78, 0.055], [0.80, 0.034], [1, 0.034]]; T_.forEach(([t, w], j) => { for (let i = 0; i < 6; i++) { p.push(i / 6 * Math.PI * 2, w, 0, who); n.push(0, 0, 0, side * (1 + t)); c.push(...(j > 3 ? skin : white), 1) } if (j) for (let i = 0; i < 6; i++) { const u = from + (j - 1) * 6; const k = (i + 1) % 6; ix.push(u + i, u + k, u + 6 + k, u + i, u + 6 + k, u + 6 + i) } }) }
  const hex = q => { const v = parseInt(q.slice(1), 16); return [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255] }
  for (let i = 0; i < N; i++) {
    const [dress, white, scarf] = WEAR[(i * 5 + (i >> 2)) % WEAR.length].map(hex); const skin = hex('#d9a27c'); const tall = 0.93 + 0.12 * r(); const w = 0.94 + 0.16 * r(); const hem = scarf
    body(i, [[0.02, 0.40 * w, 0.38 * w, hem], [0.09, 0.395 * w, 0.375 * w, hem], [0.10, 0.39 * w, 0.37 * w, dress], [0.55, 0.285 * w, 0.27 * w, dress], [0.92, 0.185 * w, 0.165 * w, dress], [1.06, 0.165 * w, 0.135 * w, dress], [1.20, 0.18 * w, 0.14 * w, dress], [1.22, 0.182 * w, 0.138 * w, white], [1.34, 0.185, 0.115, white], [1.395, 0.10, 0.075, white], [1.41, 0.052, 0.052, skin], [1.46, 0.05, 0.05, skin]], tall)
    // голова в платке, концы сзади
    body(i, [[1.44, 0.045, 0.045, skin], [1.47, 0.088, 0.092, scarf], [1.54, 0.106, 0.112, scarf], [1.61, 0.100, 0.106, scarf], [1.67, 0.062, 0.068, scarf], [1.69, 0.01, 0.01, scarf]], tall, 9); body(i, [[1.52, 0.02, 0.02, scarf], [1.44, 0.085, 0.03, scarf], [1.28, 0.10, 0.02, scarf], [1.17, 0.02, 0.015, scarf]], tall, 6, [0, -0.115])
    for (const s of [-1, 1]) arm(i, s, white, skin)
  }
  // --- вокруг: собрали у костра на месте, повернули лицом к огню и поставили
  const put = (dx, dy, az, make, sway = 1) => { const from = p.length / 4; const id = 20 + from % 7; make(id); const c_ = Math.cos(az); const s_ = Math.sin(az); const h = ground(dx, dy); for (let i = from; i < p.length / 4; i++) { const [x, z] = [p[i * 4], p[i * 4 + 2]]; p[i * 4] = dx + x * c_ + z * s_; p[i * 4 + 1] += h; p[i * 4 + 2] = dy - x * s_ + z * c_; const [u, v] = [n[i * 4], n[i * 4 + 2]]; n[i * 4] = u * c_ + v * s_; n[i * 4 + 2] = -u * s_ + v * c_; n[i * 4 + 3] = 9 + sway } }
  const SKIN = hex('#d9a27c'); const look = (dx, dy) => Math.atan2(-dx, -dy)      // лицом к огню: вперёд у фигуры +z
  const head = (id, h, cap, tall, at = [0, 0]) => body(id, [[h - 0.03, 0.045, 0.045, SKIN], [h + 0.02, 0.085, 0.09, SKIN], [h + 0.10, 0.10, 0.108, SKIN], [h + 0.13, 0.112, 0.12, cap], [h + 0.21, 0.09, 0.10, cap], [h + 0.25, 0.01, 0.01, cap]], tall, 8, at)
  const man = (shirt, cap, tall = 1) => id => { const legs = hex('#3a3440'); for (const q of [-0.09, 0.09]) body(id, [[0.02, 0.085, 0.10, hex('#2b2422')], [0.36, 0.08, 0.085, legs], [0.78, 0.105, 0.11, legs]], tall, 7, [q, 0]); body(id, [[0.70, 0.20, 0.15, shirt], [0.95, 0.185, 0.135, shirt], [1.30, 0.225, 0.13, shirt], [1.40, 0.12, 0.09, shirt], [1.44, 0.05, 0.05, SKIN]], tall); for (const q of [-1, 1]) body(id, [[0.82, 0.045, 0.05, SKIN], [0.92, 0.055, 0.06, shirt], [1.34, 0.065, 0.07, shirt]], tall, 6, [q * 0.265, 0.02]); head(id, 1.48, cap, tall) }
  const sits = (low, top, cap, extra) => id => { body(id, [[0.02, 0.34, 0.42, low], [0.30, 0.33, 0.40, low], [0.46, 0.25, 0.30, low], [0.52, 0.18, 0.16, top], [0.88, 0.21, 0.135, top], [0.97, 0.11, 0.085, top], [1.0, 0.05, 0.05, SKIN]], 1, 10); head(id, 1.04, cap, 1); extra?.(id) }
  const garmon = id => { const red = hex('#a03226'); body(id, [[0.56, 0.30, 0.11, hex('#2b2422')], [0.58, 0.31, 0.12, red], [0.82, 0.31, 0.12, red], [0.84, 0.30, 0.11, hex('#2b2422')]], 1, 8, [0, 0.27]) }
  const log = (long, thick) => id => { const from = p.length / 4; body(id, [[-long / 2, thick * 0.9, thick * 0.9, hex('#8a6a48')], [-long / 2 + 0.02, thick, thick, hex('#4b382b')], [long / 2, thick * 0.92, thick * 0.92, hex('#4b382b')]], 1, 8); for (let i = from; i < p.length / 4; i++) { const y = p[i * 4 + 1]; const x = p[i * 4]; p[i * 4] = y; p[i * 4 + 1] = x + thick; const ny = n[i * 4 + 1]; n[i * 4 + 1] = n[i * 4]; n[i * 4] = ny } }
  // дрова шатром, пламя между ними
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.2 * Math.sin(i * 5); const from = p.length / 4; const L = 1.25 + 0.4 * r(); const w = 0.055 + 0.03 * r(); const X = 0.86; body(20, [[0, w, w, hex('#2a1d17')], [L, w * 0.8, w * 0.8, hex('#3d271b')]], 1, 6); const lean = 0.62; const h = ground(0, 0); for (let j = from; j < p.length / 4; j++) { const [x, y, z] = [p[j * 4], p[j * 4 + 1], p[j * 4 + 2]]; const u = X - y * Math.sin(lean) + x * Math.cos(lean); const v = y * Math.cos(lean) + x * Math.sin(lean); p[j * 4] = u * Math.cos(a) - z * Math.sin(a); p[j * 4 + 1] = v + h; p[j * 4 + 2] = u * Math.sin(a) + z * Math.cos(a); n[j * 4 + 3] = 9 } }
  const C = q => hex(q); const AROUND = [
    [-7.0, 0.6, log(2.6, 0.17), 0, 0.3], [-7.0, 0.2, sits(C('#33303a'), C('#e9e0cc'), C('#2e2a2c'), garmon)], [-7.1, 1.35, sits(C('#7a3a4c'), C('#efe6d4'), C('#d9b15a'))], [-6.6, -1.6, man(C('#b8482f'), C('#2e2a2c'))],
    [6.6, -1.9, man(C('#e6dcc6'), C('#4a3a30'), 1.03)], [7.3, -1.0, sits(C('#38558c'), C('#f2ead8'), C('#c23a2c'))], [6.9, 0.9, man(C('#7088b4'), C('#3a302c'), 0.98)], [7.4, 1.8, man(C('#efe6d4'), C('#8a6a48'), 0.66)],
    // двое на склоне, спиной к нам
    [1.5, 6.9, sits(C('#5a3344'), C('#efe2c8'), C('#d8a848'))], [2.15, 6.8, sits(C('#2f3140'), C('#c9553a'), C('#2e2a2c'))], [-2.8, 6.6, man(C('#efe6d4'), C('#7a6248'), 0.62)], [-3.5, 6.4, man(C('#c8b89a'), C('#c9a058'), 0.58)]
  ]
  for (const [dx, dy, make, sway = 1, az] of AROUND) put(dx, dy, az ?? look(dx, dy), make, sway)
  const g = new T.BufferGeometry(); const set = (k, a) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), 4)); set('position', p); set('aN', n); set('aC', c); g.setIndex(ix); return g
}

// После ответа кадр «Пруд» у 1898 года вечерний: у самой воды левее камыша, чтобы костёр отражался целиком, а искры летели в небо, не на фоне крыши. Объектив длиннее, поэтому люди читаются, оставаясь на том берегу
export const VIEW = { name: 'Пруд', at: [-14, -113], z: -4.1, to: [-2.4, -47], rise: -2.2, near: 1.3 }
// насколько вечер праздника темнее обычного вечера года: свет неба и дымка, краски неба (по номерам из strokes.js: горизонт темнеет меньше верха)
const DEEP = { uSkyC: 0.80, uLowC: 0.80, uHazeA: 0.74, uHazeB: 0.80 }; const SKY = [0.88, 0.92, 0.80, 0.84, 0.78, 0.9, 0.74, 0.76, 0.84, 0.76, 0.82, 0.74, 0.74, 0.80]
// зарницы: когда первые две, потом через сколько секунд, где (азимут, радианы: правее костра, там за деревней восток) и какого цвета: холодная, против рыжего костра
const FIRST = [12.5, 17.5]; const NEXT = [13, 24]; const WHERE = [0.27, 0.48]; const COLD = [0.46, 0.84, 2.1]
const FULL = 10; const SETTLE = 40; const LOW = 0.55      // сколько секунд костёр горит в полную силу, за сколько оседает и до чего
const pulse = (t, a, up, down) => t < a ? 0 : (t < a + up ? (t - a) / up : Math.exp(-(t - a - up) / down))

export class Prazdnik {
  constructor (app) {
    this.app = app; const { land } = app; const [x, y] = FIRE; const near = (dx, dy) => land.height(x + dx, -y + dy); this.y = near(0, 0); this.k = 0; this.t = 0; this.turn = 0; this.on = false; this.bolt = null; this.away = []; this.night = null
    this.u = { uCircle: { value: new T.Vector4(x, 0, -y, RING) }, uTurn: { value: 0 }, uHigh: { value: 0 }, uLand: { value: Array.from({ length: 32 }, (_, i) => { const a = i / 32 * Math.PI * 2; return near(Math.sin(a) * RING, -Math.cos(a) * RING) + 0.03 }) } }; this.heart = { value: new T.Vector4(x, this.y, -y, 0) }
    this.fire = new Fires(app.scene); const g = circle(near); const sparks = quads(SPARKS); const flame = quads(TONGUES * DABS); const uniforms = { uHeart: this.heart }; const f = mat(FLAME_V, DAB_F, { ...LAY, uniforms }); const s = mat(SPARK_V, SPARK_F, { ...GLOW, uniforms })
    this.meshes = [still(g, mat(DANCE_V, SOLID_F, { uniforms: this.u }), 13), still(flame, f, 65), still(sparks, s, 66)]; app.scene.add(...this.meshes)
    // то же самое в пруду
    const halo = this.fire.meshes[1]; this.wet = [still(g, mirror(DANCE_V, SOLID_F, { uniforms: this.u }), 13), still(flame, f, 65), still(sparks, s, 66), still(halo.geometry, halo.material, halo.renderOrder)]; app.view.glass.add(...this.wet); this.show(false)
  }
  show (on) { this.on = on; for (const m of [...this.meshes, ...this.wet]) m.visible = on }
  /** собрать программы заранее, пока зритель думает над ответом */
  async ready () { if (this.warm) return; this.warm = true; await programs(this.app.renderer, [...this.meshes, ...this.wet, ...this.fire.meshes], this.app.scene, this.app.camera) }
  /** зажечь или убрать. Звать, когда кадр всё равно меняется */
  light (on) {
    if (on === this.on) return; const { app } = this; this.t = 0; this.k = on ? 1 : 0; this.show(on); this.bolt = null; this.when = FIRST.slice(); U.uFlash.value.z = 0; U.uBolt.value.set(1, 1, 1, 5.5)
    for (const b of this.away.splice(0)) b.off = false; if (on) { this.deepen(); for (const b of app.view.zoo?.list || []) if (/^(cow|sheep|horse|goose|calf)/.test(b.kind) && !b.off && Math.hypot(b.x - FIRE[0], b.z + FIRE[1]) < 24) { b.off = true; this.away.push(b) } this.burn() } else { this.fire.set(0, { power: 0 }); this.fire.step(U.uTime.value); app.view.heaven() }
  }
  // темнее, чем просто вечер. Числа обычного вечера вернутся, когда на дворе снова будет день: тогда их смены не видно
  deepen () { const { nebo } = this.app; if (this.night) return; this.night = { dusk: nebo.dusk, sky: U.uSkyE.value.map(c => c.toArray()) }; nebo.dusk = Object.fromEntries(Object.entries(nebo.dusk).map(([n, c]) => [n, DEEP[n] ? c.map(x => x * DEEP[n]) : c])); U.uSkyE.value.forEach((c, i) => c.multiplyScalar(SKY[i])); const g = nebo.ground; nebo.ground = -1; nebo.light(g); this.app.view.heaven() }
  dawn () { const { nebo } = this.app; nebo.dusk = this.night.dusk; U.uSkyE.value.forEach((c, i) => c.set(...this.night.sky[i])); this.night = null }
  burn () { const [x, y] = FIRE; const { k } = this; this.fire.set(0, { at: [x, y, this.y + 0.1], power: 46 * k, flame: 0, lamp: [0, 0, 2.1], halo: 5.5 + 5 * k, glow: 0.40 * k, color: [1, 0.44, 0.13], calm: 0.14 }) }

  // вспышка далеко за горизонтом, без звука: три толчка подряд, меньше секунды. Кузнечики на миг смолкают, хоровод ничего не замечает
  storm (dt) {
    const f = U.uFlash.value; if (this.t > this.when[0]) { this.when.shift(); if (!this.when.length) this.when.push(this.t + NEXT[0] + (NEXT[1] - NEXT[0]) * Math.random()); this.bolt = { t: 0, az: WHERE[0] + (WHERE[1] - WHERE[0]) * Math.random(), k: 1.15 + 0.4 * Math.random() }; this.hush = 1 }
    const b = this.bolt; if (!b) return; b.t += dt; const k = b.k * (0.55 * pulse(b.t, 0, 0.05, 0.09) + pulse(b.t, 0.19, 0.04, 0.12) + 0.45 * pulse(b.t, 0.52, 0.05, 0.22)); f.set(b.az, 0.05, b.t > 2 ? 0 : k, 0.045); U.uBolt.value.set(...COLD, 10); this.app.view.heaven(); if (b.t > 2) { this.bolt = null; U.uBolt.value.set(1, 1, 1, 5.5) }
  }
  // песня и треск слышны, только пока горит; к зарницам гуляние тише. Имена из ../звук/1898.json. Играет плясовая зрителя (posle-1898 в ../звук/muzyka.js): наша песня молчит, двух хороводов сразу не надо
  sound (dt) {
    const { now } = this.app.tune || {}; const his = now?.key === 'posle-1898' && !now.trial; this.hush = Math.max(0, (this.hush || 0) - dt / 3); const level = { gulyanie: this.on && !his ? smooth(0, 2.5, this.t) * (0.55 + 0.45 * (this.k - LOW) / (1 - LOW)) : 0, koster: this.on ? this.k : 0, kuznechiki: 1 - 0.85 * smooth(0, 0.5, this.hush), deti: this.app.nebo.ground > 0.3 || this.app.nebo.on ? 0 : 1 }
    for (const s of this.app.zvuk?.list || []) if (s.id in level) { s.full ??= s.gainTo; s.gainTo = s.full * level[s.id] }
  }

  step (dt) {
    this.sound(dt); if (!this.on) { if (this.night && this.app.nebo.k === 0 && this.app.nebo.ground === 0) this.dawn(); return }
    this.t += dt; this.k = 1 - (1 - LOW) * smooth(FULL, FULL + SETTLE, this.t); this.burn(); this.fire.step(U.uTime.value); this.heart.value.w = this.k; this.storm(dt)
    // круг сходится к огню с поднятыми руками и расходится
    const b = smooth(0.35, 0.95, 0.5 + 0.5 * Math.sin(this.t * Math.PI * 2 / 17 - 1.2)); this.u.uHigh.value = b; this.u.uCircle.value.w = RING - 0.8 * b; this.turn += dt * PACE * (1 - 0.35 * b); this.u.uTurn.value = this.turn
  }
}

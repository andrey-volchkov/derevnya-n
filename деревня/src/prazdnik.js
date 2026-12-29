// Праздник последнего снопа, вечер августа 1898 года. Придумал Андрей 28 декабря 2026: «какой-нибудь праздник, хороводы, вечером костёр». Людей вблизи показывать нельзя, поэтому костёр горит на том берегу пруда, а хоровод виден тёмными фигурками против огня.
// Здесь только люди и костёр. Весь кадр, от заката до тучи, ведёт horovod.js: он меняет k (сила огня, 0…1), breeze (ветер), pace (как быстро идёт круг) и voice (что слышно).
//   const p = new Prazdnik(app); await p.ready(); p.light(true); p.k = 0.4; p.step(dt)      // шаг нужен каждый кадр, и пока не горит: он же ведёт звуки
import { DAB_F, DAB_V, LAY, T, U, clamp, lin, mat, mirror, programs, quads, rng, smooth, still, table } from './core.js'
import { Fires } from './ogon.js'
import { SOLID_F } from './village.js'

export const FIRE = [-6.5, -47.5]                   // где костёр, метры карты: луг над прудом, до плетней и дворов больше десяти метров
const N = 32; const RING = 5.2; const PACE = 0.105      // сколько человек в кругу, радиус, радиан в секунду. Между соседями чуть больше метра: руки опущены и сцеплены, круг держится как одно целое
const SPARKS = 90; const TONGUES = 5; const DABS = 34      // искры; языки пламени и мазков в каждом

// Фигуры свои, без лиц: на них смотрят с шестидесяти метров, против заката. Каждая собрана дважды: тёмное тело, оно даёт силуэт, и мазки поверх него, теми же краской и кистью, что трава и крыши.
// Позу считает видеокарта, одну и ту же для тела и для мазков. who: номер в кругу и рост в дробной части. w: 0 тело; ±(1 + t) рука, t доля пути от плеча до ладони; ±4 нога; больше восьми: стоят и сидят вокруг, место уже посчитано
// Мазок и тело лежат в своей системе: x вправо, y вверх, z вперёд; у руки z вдоль неё. pose вернёт место и поворот
const POSE = /* glsl */`uniform vec4 uCircle; uniform float uTurn, uHigh, uBreeze, uLand[32];
const float ST = 6.28318 / ${N}.;
float land(float a) { float k = fract(a / 6.28318) * 32.; int i = int(k); return mix(uLand[i & 31], uLand[(i + 1) & 31], fract(k)); }
vec3 on(float a, float r) { return vec3(uCircle.x + sin(a) * r, land(a), uCircle.z - cos(a) * r); }
mat3 pose(float who, float w, vec3 q, out vec3 P) {
  float i = floor(who), tall = .5 + fract(who), k = abs(w); vec3 blow = vec3(.96, 0., .28) * uBreeze;
  if (k > 8.) { float up = max(q.y - uLand[0], 0.); P = vec3(uCircle.x, 0., uCircle.z) + q + vec3(1., 0., .4) * (k - 9.) * up * up * .010 * sin(uTime * 1.5 + i * 2.); return mat3(1.); }
  float a = uTurn + i * ST, R = uCircle.w + .07 * sin(i * 2.4), beat = uTurn * uCircle.w * 5.4 + .45 * sin(i * 1.7); vec3 B = on(a, R), T = vec3(cos(a), 0., sin(a)); B.y += .016 * abs(sin(beat));
  // лицом в круг и по ходу
  float y = a + 3.14159 - .58 + .07 * sin(uTime * .7 + i * 2.1), lean = .022 * sin(beat * .5 + i); vec3 F = vec3(sin(y), 0., -cos(y)), L = vec3(-cos(y), 0., -sin(y)); mat3 M = mat3(L, vec3(0., 1., 0.), F);
  if (k < .5 || k > 3.) { P = B + M * q + L * q.y * lean; float low = max(.90 * tall - q.y, 0.); if (k > 3.) P += T * low * .30 * sin(beat + (w > 0. ? 0. : 3.14159)); else P += (T * (.075 * sin(beat) - .05) + blow * .16 * (.7 + .3 * sin(uTime * 3.1 + i))) * low; return M; }
  float s = sign(w), t = k - 1., b = a + s * ST * .5; vec3 S = B + L * .175 * tall * (dot(L, T) * s > 0. ? 1. : -1.) + L * 1.34 * tall * lean + vec3(0., 1.335 * tall, 0.), H = on(b, uCircle.w - .05); H.y += mix(.84, 1.22, uHigh) + .022 * sin(b * 9. + uTime * 1.9);
  vec3 D = H - S; float l = length(D); D /= l; vec3 X = normalize(cross(D, vec3(0., 1., .001))), Y = cross(X, D); P = mix(S, H, t) - (vec3(0., 1., 0.) * .8 - F * .25) * sqrt(max(.40 - l * l, .004)) * .55 * sin(t * 3.14159) + X * q.x + Y * q.y; return mat3(X, Y, D); }
`
const DANCE_V = POSE + /* glsl */`in vec4 position, aN, aC; out vec3 vP, vN, vC; out vec2 vU; out float vA, vK;
void main() { mat3 M = pose(position.w, aN.w, position.xyz, vP); vN = M * aN.xyz; vC = toLin(aC.rgb) * .50; vA = aC.a; vU = vec2(0.); vK = 0.; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`
// мазки одежды, по пять клеток таблицы: [кто, что, случайное, тень], [место, длина], [направление, ширина], [нормаль, насколько повёрнут к нам], краска
const WEAR_V = DAB_V + POSE + /* glsl */`uniform sampler2D uSet; vec4 get(int k) { return texelFetch(uSet, ivec2(k & 1023, k >> 10), 0); }
void main() { int i = dabId() * 5; vec4 a = get(i), b = get(i + 1), c = get(i + 2), n = get(i + 3), k = get(i + 4); vec3 P; mat3 M = pose(a.x, a.y, b.xyz, P); vec3 N = normalize(M * n.xyz), X = normalize(M * c.xyz); if (dot(N, normalize(uEye - P)) < -.30) { none(); return; }
  float vis = sunAt(P + vec3(0., .25, 0.)); vC = vec4(paint(k.rgb, N, vis, a.w, h13(a.z * 917.).xy, P), .10); put(dabCorner(), P, X, N, b.w, c.w, n.w, .035, a.z, vec3(0.)); }`

// искры: высоко, медленно, гаснут по одной
const SPARK_V = DAB_V + /* glsl */`uniform vec4 uHeart; uniform float uBreeze; void main() { int i = dabId(); vec3 r = h13(float(i) * 1.91 + 2.3), z; float pace = .10 + .10 * r.y, t = fract(r.x + uTime * pace), life = floor(r.x + uTime * pace); z = h13(r.z * 57. + life * 4.1); if (uHeart.w < .02 || z.z > uHeart.w || t > .35 + .65 * z.x) { none(); return; }
  float w = .5 + 2.6 * t; vec3 A = uHeart.xyz + vec3((z.x - .5) * w + (2.2 + 9. * uBreeze) * t * t + .30 * sin(uTime * 1.7 + z.y * 20. + t * 9.) * t, 1.2 + 8.5 * t * (.55 + .6 * z.y), (z.y - .5) * w + 1.1 * t * t); float blink = .6 + .4 * sin(uTime * 17. + r.z * 40.), d = distance(A, uEye), s = max(.030, 1.15 * uPx * d) * (1. - .5 * t);
  vC = vec4(mix(vec3(1.25, .86, .36), vec3(1.25, .34, .02), t) * (.75 + .25 * blink), .06); put(dabCorner(), A, normalize(vec3(.3, 1., .1)), vec3(0., 0., 1.), s * 1.7, s, 1., .02, r.z, vec3(0.)); }`
const SPARK_F = 'in vec2 vUv; in vec4 vC; in float vT, vS; out vec4 o; void main() { vec2 q = fract(vUv * vec2(4., 14.6666)) * 2. - 1.; float a = 1. - dot(q, q); if (a < .05) discard; o = vec4(vC.rgb * smoothstep(.0, .8, a), 0.); }'
const GLOW = { depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }      // светится, а не закрашивает

// пламя большого костра: языки поднимаются по очереди, светлое только у самых дров, выше рыжее и красное. Мелкому огню из ogon.js такой рост не под силу: он расплывается жёлтым пятном
const FLAME_V = DAB_V + /* glsl */`uniform vec4 uHeart; uniform float uBreeze; void main() { int i = dabId(), f = i / ${DABS}; float k = uHeart.w; if (k < .02) { none(); return; } vec3 g = h13(float(f) * 7.7 + 1.3), r = h13(float(i) * 1.37 + 3.1); float pace = .80 + .45 * r.y, t = fract(r.x + uTime * pace), life = floor(r.x + uTime * pace); vec3 z = h13(r.z * 91. + life * 3.7);
  float a = float(f) * 1.257 + .5, lick = .62 + .38 * sin(uTime * (2.1 + g.x) + g.y * 6.3) * sin(uTime * (3.7 + g.z) + g.x * 6.3), tall = (f == 0 ? 3.5 : 1.5 + 1.2 * g.x) * (.7 + .3 * lick) * (.30 + .70 * k), out_ = f == 0 ? 0. : .52, thin = (1. - t) * (.6 + .4 * k); vec3 c0 = uHeart.xyz + vec3(sin(a), 0., cos(a)) * out_ * (1. - .75 * t);
  float sway = (.16 * sin(uTime * 3.1 + float(f) * 2.4 - t * 4.) + .20 + 1.15 * uBreeze) * t * t * tall * .5, q = z.x * 6.2832, m = sqrt(z.y) * .34 * thin; vec3 A = c0 + vec3(sin(q) * m + sway, .10 + t * tall, cos(q) * m); float len = .52 * (1. - .45 * t) * (.7 + .6 * z.z) * (.6 + .4 * k), wid = .15 * (1. - .6 * t) * (.8 + .5 * r.z);
  vec3 c = mix(mix(vec3(1., .84, .44), vec3(1., .52, .13), smoothstep(.02, .30, t + .25 * (z.y - .4))), vec3(.84, .20, .04), smoothstep(.34, .85, t + .2 * (z.z - .5))); if (t > .72 + .28 * z.z) { none(); return; }
  vC = vec4(c, .06); put(dabCorner(), A, normalize(vec3(sway * .8 - sin(q) * .25 * (1. - t), 1., .1)), vec3(0., 0., 1.), len, wid, 1., .02, r.z, vec3(0.)); }`

// крашеный холст, кумач, белёные рукава: [юбка или сарафан, рубаха, платок и кайма]. Ярких немного, остальное домашнее
const WEAR = [['#a8332a', '#efe6d4', '#e8c070'], ['#34466e', '#f2ead8', '#c23a2c'], ['#7c3a30', '#efe2c8', '#f3ecdd'], ['#5c2b44', '#f2ead8', '#d8a848'], ['#2f5a52', '#efe6d4', '#f1e4cc'], ['#b04a34', '#f4eddc', '#f3ecdd'], ['#3c3c5e', '#efe2c8', '#c8503a']]
const SHIRTS = ['#efe4cc', '#b23a2a', '#d9c49a', '#efe6d4', '#8d4a34', '#c9b48c', '#e6dac0', '#50648c']; const CAPS = ['#2b2422', '#3a302c', '#54453a', '#2e2a30']
const SKIN = '#cf9672'; const DARK = '#241c1c'; const THICK = 27      // мазков на квадратный метр одежды

/** Все фигуры: круг и те, кто вокруг. Вернёт тело одной сеткой и таблицу мазков. ground: высота земли в стольких метрах от костра на восток и на юг */
function people (ground) {
  const p = []; const n = []; const c = []; const ix = []; const dabs = []; const r = rng(11); const hex = q => { const v = parseInt(q.slice(1), 16); return [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255] }
  const dab = (who, w, at, len, dir, wid, nn, face, col, tone = 1, ao = 1) => { const [x, y, z] = lin(col); dabs.push({ who, w, rnd: r(), ao, at, len, dir, wid, n: nn, face, col: [x * tone, y * tone, z * tone] }) }
  // тело вращения: rows [[высота, полуширина, полутолщина, краска]]; w: что это (см. pose); folds: складки. Мазки ложатся сверху вниз, как висит ткань
  const body = (who, rows, { tall = 1, seg = 9, at = [0, 0], w = 0, folds = 0, thick = THICK } = {}) => {
    const from = p.length / 4; rows.forEach(([h, a, b, col], j) => { const [h0, a0] = rows[Math.max(0, j - 1)]; const [h1, a1] = rows[Math.min(rows.length - 1, j + 1)]; const s = Math.hypot(h1 - h0, a1 - a0) || 1; for (let i = 0; i < seg; i++) { const q = i / seg * Math.PI * 2; p.push(at[0] + Math.cos(q) * a * 0.94, h * tall, at[1] + Math.sin(q) * b * 0.94, who); n.push(Math.cos(q) * (h1 - h0) / s, -(a1 - a0) / s, Math.sin(q) * (h1 - h0) / s, w); c.push(...hex(col), 1) } if (j) for (let i = 0; i < seg; i++) { const u = from + (j - 1) * seg; const k = (i + 1) % seg; ix.push(u + i, u + k, u + seg + k, u + i, u + seg + k, u + seg + i) } })
    const turn = r() * 6.28; for (let j = 1; j < rows.length; j++) {
      const [h0, a0, b0] = rows[j - 1]; const [h1, a1, b1, col] = rows[j]; if (a1 < 0.02 && j === rows.length - 1) continue; const dh = (h1 - h0) * tall; const round = Math.PI * (a0 + a1 + b0 + b1) / 2; const slant = Math.hypot(dh, a1 - a0); const m = Math.max(round * slant > 0.006 ? 3 : 0, Math.round(round * slant * thick)); const long = clamp(slant * 0.62, 0.05, 0.24)
      for (let i = 0; i < m; i++) { const q = turn + (i + r() * 0.8) / m * Math.PI * 2 + j; const t = clamp(m < 8 ? 0.25 + 0.5 * r() : r()); const A = a0 + (a1 - a0) * t; const B = b0 + (b1 - b0) * t; const x = Math.cos(q); const z = Math.sin(q); const fold = folds ? 1 + 0.26 * Math.sin(q * folds) : 1; dab(who, w, [at[0] + x * A, (h0 + (h1 - h0) * t) * tall, at[1] + z * B], long * (0.75 + 0.5 * r()), [x * (a1 - a0) + 0.05 * (r() - 0.5), dh, z * (b1 - b0) + 0.05 * (r() - 0.5)], clamp(round * 0.045, 0.022, 0.062) * (0.8 + 0.5 * r()), [x, 0.12, z], 0.55, col, fold * (0.82 + 0.36 * r()), 0.55 + 0.45 * clamp((h0 + (h1 - h0) * t) / 1.1)) }
    }
  }
  const arm = (who, side, sleeve) => { const from = p.length / 4; const rows = [[0, 0.075], [0.3, 0.085], [0.66, 0.075], [0.82, 0.046], [0.84, 0.034], [1, 0.034]]; rows.forEach(([t, w], j) => { for (let i = 0; i < 6; i++) { const q = i / 6 * Math.PI * 2; p.push(Math.cos(q) * w, Math.sin(q) * w, 0, who); n.push(Math.cos(q), Math.sin(q), 0, side * (1 + t)); c.push(...hex(j > 3 ? SKIN : sleeve), 1) } if (j) for (let i = 0; i < 6; i++) { const u = from + (j - 1) * 6; const k = (i + 1) % 6; ix.push(u + i, u + k, u + 6 + k, u + i, u + 6 + k, u + 6 + i) } }); for (let i = 0; i < 7; i++) { const t = i < 6 ? 0.10 + 0.13 * i : 0.92; const q = i * 2.4 + r(); const w = i < 6 ? 0.075 : 0.03; dab(who, side * (1 + t), [Math.cos(q) * w, Math.sin(q) * w, 0], i < 6 ? 0.11 : 0.05, [0, 0, 1], i < 6 ? 0.045 : 0.03, [Math.cos(q), Math.sin(q), 0], 0.7, i < 6 ? sleeve : SKIN, 0.85 + 0.3 * r()) } }
  const face = (who, h, o) => body(who, [[h - 0.05, 0.05, 0.05, SKIN], [h + 0.02, 0.084, 0.088, SKIN], [h + 0.12, 0.096, 0.102, SKIN]], { ...o, seg: 8, thick: 60 })
  const scarf = (who, h, col, o) => { const { at = [0, 0] } = o; face(who, h, o); body(who, [[h - 0.01, 0.094, 0.090, col], [h + 0.07, 0.112, 0.114, col], [h + 0.14, 0.112, 0.118, col], [h + 0.19, 0.092, 0.098, col], [h + 0.225, 0.012, 0.012, col]], { ...o, at: [at[0], at[1] - 0.022], seg: 8, thick: 60 }); body(who, [[h + 0.06, 0.02, 0.03, col], [h - 0.04, 0.10, 0.045, col], [h - 0.22, 0.11, 0.030, col], [h - 0.34, 0.02, 0.018, col]], { ...o, at: [at[0], at[1] - 0.115], seg: 6, thick: 44 }) }
  const cap = (who, h, col, o) => { face(who, h, o); body(who, [[h + 0.075, 0.106, 0.116, DARK], [h + 0.115, 0.110, 0.122, col], [h + 0.155, 0.128, 0.138, col], [h + 0.19, 0.10, 0.11, col], [h + 0.20, 0.012, 0.012, col]], { ...o, seg: 8, thick: 60 }) }
  const woman = (who, [dress, white, kerchief], w, o) => {
    body(who, [[0.03, 0.375 * w, 0.355 * w, dress], [0.52, 0.292 * w, 0.272 * w, dress], [0.86, 0.205 * w, 0.18 * w, dress], [1.02, 0.158 * w, 0.128 * w, dress], [1.16, 0.172 * w, 0.132 * w, dress]], { ...o, folds: 9 }); body(who, [[1.14, 0.176 * w, 0.134 * w, white], [1.32, 0.182, 0.112, white], [1.385, 0.11, 0.078, white], [1.42, 0.05, 0.05, SKIN]], o); scarf(who, 1.47, kerchief, o)
  }
  const man = (who, shirt, hat, o, legs = 0) => {
    for (const q of [-1, 1]) body(who, [[0.02, 0.066, 0.10, DARK], [0.36, 0.072, 0.080, DARK], [0.38, 0.078, 0.085, '#332c36'], [0.80, 0.098, 0.105, '#3c3440']], { ...o, at: [(o.at?.[0] || 0) + q * 0.085, o.at?.[1] || 0], w: legs ? q * legs : o.w, seg: 6 })
    body(who, [[0.68, 0.196, 0.150, shirt], [0.92, 0.180, 0.132, shirt], [0.93, 0.184, 0.136, DARK], [0.96, 0.184, 0.136, DARK], [0.97, 0.182, 0.132, shirt], [1.30, 0.212, 0.124, shirt], [1.395, 0.115, 0.082, shirt], [1.43, 0.052, 0.052, SKIN]], o); cap(who, 1.48, hat, o)
  }

  // --- круг: женщин больше, между ними парни и трое детей
  const WHO = 'жжмжжмджмжжжмжжмжджжмжмжждмж'; for (let i = 0; i < N; i++) {
    const kind = WHO[i % WHO.length]; const tall = kind === 'д' ? 0.66 + 0.10 * r() : kind === 'м' ? 1.0 + 0.07 * r() : 0.93 + 0.07 * r(); const who = i + tall - 0.5; const o = { tall }; const set = WEAR[(i * 5 + (i >> 2)) % WEAR.length]
    if (kind === 'м') { const shirt = SHIRTS[(i * 3) % SHIRTS.length]; man(who, shirt, CAPS[i % 4], o, 4); for (const s of [-1, 1]) arm(who, s, shirt) } else { woman(who, set, 0.92 + 0.14 * r(), o); for (const s of [-1, 1]) arm(who, s, set[1]) }
  }
  // --- вокруг: собрали у костра на месте, повернули куда надо и поставили
  const rest = { w: 10 }; const spin = (v, i, C, S) => { const x = v[i]; const z = v[i + 2]; v[i] = x * C + z * S; v[i + 2] = -x * S + z * C }
  const put = (dx, dy, az, make, sway = 1) => { const from = p.length / 4; const first = dabs.length; make(40 + from % 7); const C = Math.cos(az); const S = Math.sin(az); const h = ground(dx, dy); for (let i = from; i < p.length / 4; i++) { spin(p, i * 4, C, S); p[i * 4] += dx; p[i * 4 + 1] += h; p[i * 4 + 2] += dy; spin(n, i * 4, C, S); n[i * 4 + 3] = 9 + sway } for (const d of dabs.slice(first)) { spin(d.at, 0, C, S); d.at[0] += dx; d.at[1] += h; d.at[2] += dy; spin(d.dir, 0, C, S); spin(d.n, 0, C, S); d.w = 9 + sway } }
  const look = (dx, dy) => Math.atan2(-dx, -dy); const hand = (who, q, col, o) => body(who, [[0.86, 0.036, 0.038, SKIN], [0.93, 0.050, 0.052, col], [1.33, 0.062, 0.066, col]], { ...o, at: [q * 0.235, 0.03], seg: 6 })
  const M = (i, tall = 1) => who => { const s = SHIRTS[i % SHIRTS.length]; const o = { ...rest, tall }; man(who, s, CAPS[i % 4], o); hand(who, -1, s, o); hand(who, 1, s, o) }; const W = (i, tall = 0.96) => who => { const s = WEAR[i % WEAR.length]; const o = { ...rest, tall }; woman(who, s, 1, o); hand(who, -1, s[1], o); hand(who, 1, s[1], o) }
  const sits = (low, top, make, extra) => who => { body(who, [[0.03, 0.34, 0.42, low], [0.30, 0.33, 0.40, low], [0.46, 0.25, 0.30, low], [0.52, 0.18, 0.16, low]], rest); body(who, [[0.50, 0.18, 0.15, top], [0.86, 0.205, 0.13, top], [0.955, 0.11, 0.08, top], [0.99, 0.05, 0.05, SKIN]], rest); make(who, 1.04, extra?.[0] || CAPS[0], rest); extra?.[1]?.(who) }
  const garmon = who => body(who, [[0.56, 0.29, 0.11, DARK], [0.58, 0.30, 0.12, '#a03226'], [0.82, 0.30, 0.12, '#a03226'], [0.84, 0.29, 0.11, DARK]], { ...rest, at: [0, 0.27], seg: 8 })
  const log = (long, thick) => who => { const from = p.length / 4; const first = dabs.length; const wood = '#4b382b'; body(who, [[-long / 2, thick * 0.9, thick * 0.9, '#8a6a48'], [-long / 2 + 0.02, thick, thick, wood], [long / 2, thick * 0.92, thick * 0.92, wood]], { ...rest, seg: 8 }); const lay = (v, i, up) => { const x = v[i]; v[i] = v[i + 1]; v[i + 1] = x + up }; for (let i = from; i < p.length / 4; i++) { lay(p, i * 4, thick); lay(n, i * 4, 0) } for (const d of dabs.slice(first)) { lay(d.at, 0, thick); lay(d.dir, 0, 0); lay(d.n, 0, 0) } }
  // дрова шатром, пламя между ними
  put(0, 0, 0, who => { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.2 * Math.sin(i * 5); const from = p.length / 4; const first = dabs.length; const w = 0.055 + 0.03 * r(); body(who, [[0, w, w, '#2a1d17'], [1.25 + 0.4 * r(), w * 0.8, w * 0.8, '#4a3122']], { ...rest, seg: 6 }); const C = Math.cos(0.62); const S = Math.sin(0.62); const tip = (v, j, far) => { const [x, y, z] = [v[j], v[j + 1], v[j + 2]]; const u = far - y * S + x * C; v[j] = u * Math.cos(a) - z * Math.sin(a); v[j + 1] = y * C + x * S; v[j + 2] = u * Math.sin(a) + z * Math.cos(a) }; for (let j = from; j < p.length / 4; j++) { tip(p, j * 4, 0.86); tip(n, j * 4, 0) } for (const d of dabs.slice(first)) { tip(d.at, 0, 0.86); tip(d.dir, 0, 0); tip(d.n, 0, 0) } } }, 0)
  for (const [dx, dy, make, sway = 1, az] of around({ M, W, log, garmon, sits, scarf, cap })) put(dx, dy, az ?? look(dx, dy), make, sway)

  const g = new T.BufferGeometry(); const set = (k, a) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), 4)); set('position', p); set('aN', n); set('aC', c); g.setIndex(ix)
  const t = new Float32Array(dabs.length * 20); dabs.forEach((d, i) => t.set([d.who, d.w, d.rnd, d.ao, ...d.at, d.len, ...d.dir, d.wid, ...d.n, d.face, ...d.col, 0], i * 20)); return { g, wear: table(t, 1024), count: dabs.length }
}
// кто стоит и сидит вокруг, метры от костра: на восток, на юг. Кучками, как на гулянье: гармонист на бревне, старики, девушки, кто-то у самой воды спиной к нам
const around = ({ M, W, log, garmon, sits, scarf, cap }) => [
  [-8.6, 0.6, log(2.6, 0.17), 0, 0.3], [-8.5, 0.1, sits('#33303a', '#e9e0cc', cap, ['#2e2a2c', garmon])], [-8.7, 1.35, sits('#7a3a4c', '#efe6d4', scarf, ['#d9b15a'])], [-8.2, -1.7, M(1)], [-9.1, -2.3, M(3)], [-9.6, -0.9, W(2)],
  [8.3, -2.6, M(0, 1.03)], [8.9, -1.9, W(1)], [9.4, -2.8, W(5)], [8.9, 0.6, log(2.4, 0.16), 0, -0.3], [8.8, 0.1, sits('#38435c', '#f2ead8', scarf, ['#c23a2c'])], [8.9, 1.2, sits('#3a3238', '#d9c49a', cap, ['#54453a'])], [9.6, 2.3, M(6, 0.66)],
  [-3.4, -9.0, W(0)], [-2.6, -9.5, M(4)], [-1.7, -9.1, W(3)], [3.2, -9.4, M(2)], [4.0, -8.9, M(7)], [4.9, -9.6, W(6)], [13.6, -4.6, M(5)], [14.4, -4.2, W(4)], [-14.2, -3.4, W(1)], [-13.4, -3.9, M(0)], [-14.9, -4.4, W(5, 0.7)],
  // спиной к нам, у воды
  [1.9, 8.6, sits('#5a3344', '#efe2c8', scarf, ['#d8a848'])], [2.6, 8.5, sits('#2f3140', '#c9553a', cap, ['#2e2a2c'])], [-4.6, 8.0, M(3, 0.62)], [-5.3, 7.7, M(5, 0.58)], [6.6, 7.6, W(2)], [7.3, 7.9, W(6)]
]

const FAR = /^(kuznica|valek|kolodec|pesnya|voz|brichka|melnica|chitaet|rebenok)$/      // в праздник не работают, а бабушку у воды и песню с поля сейчас не слышно

export class Prazdnik {
  constructor (app) {
    this.app = app; const { land } = app; const [x, y] = FIRE; const near = (dx, dy) => land.height(x + dx, -y + dy); this.y = near(0, 0); this.k = 0; this.t = 0; this.turn = 0; this.on = false; this.away = []; this.breeze = { value: 0 }; this.pace = 1; this.voice = { song: 1, crickets: 1, wind: 1, rest: 1 }
    this.u = { uBreeze: this.breeze, uCircle: { value: new T.Vector4(x, 0, -y, RING) }, uTurn: { value: 0 }, uHigh: { value: 0 }, uLand: { value: Array.from({ length: 32 }, (_, i) => { const a = i / 32 * Math.PI * 2; return near(Math.sin(a) * RING, -Math.cos(a) * RING) + 0.03 }) } }; this.heart = { value: new T.Vector4(x, this.y, -y, 0) }
    this.fire = new Fires(app.scene); const { g, wear, count } = people(near); this.count = count; const sparks = quads(SPARKS); const flame = quads(TONGUES * DABS); const cloth = quads(count); const uniforms = { uHeart: this.heart, uBreeze: this.breeze }; const f = mat(FLAME_V, DAB_F, { ...LAY, uniforms }); const s = mat(SPARK_V, SPARK_F, { ...GLOW, uniforms }); const w = mat(WEAR_V, DAB_F, { ...LAY, uniforms: { ...this.u, uSet: { value: wear } } })
    this.meshes = [still(g, mat(DANCE_V, SOLID_F, { uniforms: this.u }), 13), still(cloth, w, 28), still(flame, f, 65), still(sparks, s, 66)]; app.scene.add(...this.meshes)
    // то же самое в пруду
    const halo = this.fire.meshes[1]; this.wet = [still(g, mirror(DANCE_V, SOLID_F, { uniforms: this.u }), 13), still(cloth, w, 28), still(flame, f, 65), still(sparks, s, 66), still(halo.geometry, halo.material, halo.renderOrder)]; app.view.glass.add(...this.wet); this.show(false)
  }
  show (on) { this.on = on; for (const m of [...this.meshes, ...this.wet]) m.visible = on }
  /** собрать программы заранее, пока зритель думает над ответом */
  async ready () { if (this.warm) return; this.warm = true; await programs(this.app.renderer, [...this.meshes, ...this.wet, ...this.fire.meshes], this.app.scene, this.app.camera) }
  /** собрать людей у пруда или убрать. Звать, когда кадр всё равно меняется */
  light (on) {
    if (on === this.on) return; const { app } = this; this.t = 0; this.show(on); for (const b of this.away.splice(0)) b.off = false
    if (on) { for (const b of app.view.zoo?.list || []) if (/^(cow|sheep|horse|goose|calf)/.test(b.kind) && !b.off && Math.hypot(b.x - FIRE[0], b.z + FIRE[1]) < 26) { b.off = true; this.away.push(b) } this.burn() } else { this.k = 0; this.breeze.value = 0; this.voice = { song: 1, crickets: 1, wind: 1, rest: 1 }; this.fire.set(0, { power: 0 }); this.fire.step(U.uTime.value) }
  }
  burn () { const [x, y] = FIRE; const { k } = this; this.fire.set(0, { at: [x, y, this.y + 0.1], power: 46 * k * k, flame: 0, lamp: [0, 0, 2.1], halo: 5.5 + 5 * k, glow: 0.40 * k * k, color: [1, 0.44, 0.13], calm: 0.14 }) }

  // что слышно: ведёт horovod.js через voice. Имена из ../звук/1898.json. 
  sound () {
    const { song, crickets, wind, rest } = this.voice; const { on } = this; const level = { gulyanie: on ? song : 0, koster: on ? this.k : 0, kuznechiki: crickets, veter: wind, deti: on || this.app.nebo.ground > 0.3 || this.app.nebo.on ? 0 : 1 }
    for (const s of this.app.zvuk?.list || []) { const k = level[s.id] ?? (FAR.test(s.id) ? (on ? 0 : 1) : rest); if (s.id === 'pesnya') { if (on) s.gainTo = 0; continue } if (s.kind === 'vezde' || (k === 1 && s.full === undefined)) continue; s.full ??= s.gainTo; s.gainTo = s.full * k }
  }

  step (dt) {
    this.sound(); if (!this.on) return; this.t += dt; this.burn(); this.fire.step(U.uTime.value); this.heart.value.w = this.k
    // круг изредка сходится к огню, руки поднимаются, и снова расходится
    const b = smooth(0.45, 0.98, 0.5 + 0.5 * Math.sin(this.t * Math.PI * 2 / 26 - 1.9)); this.u.uHigh.value = b; this.u.uCircle.value.w = RING - 0.75 * b; this.turn += dt * PACE * this.pace * (1 - 0.30 * b); this.u.uTurn.value = this.turn
  }
}

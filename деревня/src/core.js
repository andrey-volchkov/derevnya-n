// Общие кирпичики: загрузка, числа, свет, тень, мазок, экранный проход. Взято из живой пробы «Визуала» и расширено на всю деревню.
import * as T from 'three'
export { T }

// ---------------------------------------------------------------- файлы
const TYPES = { f4: Float32Array, i1: Int8Array, u1: Uint8Array, i2: Int16Array, u2: Uint16Array, u4: Uint32Array }
export class Pack {
  constructor (b) { const n = new Uint32Array(b, 0, 1)[0]; this.b = b; this.base = 8 + n; this.head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))) }
  has (k) { return k in this.head }
  arr (k) { const e = this.head[k]; return new TYPES[e.t](this.b, this.base + e.o, e.n * e.c) }
  at (k, C = T.BufferAttribute) { const e = this.head[k]; return new C(this.arr(k), e.c, e.norm ?? false) }
}
// все файлы идут через один счётчик: по нему закрашивается год на заставке
let all = 1; let got = 0; let tell = () => {}; export const watch = (bytes, f) => { all = bytes; tell = f }
// связь моргнула: пробуем ещё дважды, прежде чем сдаться
const call = async (url, tries = 2) => { for (;;) try { return await fetch(url) } catch (e) { if (!tries--) throw e; await new Promise(a => setTimeout(a, 700)) } }
const grab = async name => { const r = await call(`data/${name}?v=${__DATA__}`); if (!r.ok) throw new Error(`не загрузился файл ${name}`); return r.body.pipeThrough(new TransformStream({ transform (c, k) { got += c.length; tell(Math.min(got / all, 0.99)); k.enqueue(c) } })) }
export const bin = async name => new Pack(await new Response((await grab(name)).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
export const image = async name => createImageBitmap(await new Response(await grab(name)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
export const json = async name => new Response(await grab(name)).json()

// ---------------------------------------------------------------- картинки для видеокарты
export function tex (im, { wrap = T.RepeatWrapping, mips = true, aniso = 8 } = {}) { const t = new T.Texture(im); t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = wrap; t.flipY = false; t.generateMipmaps = mips; t.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t }
export function data (a, w, h, { format = T.RGBAFormat, type = T.UnsignedByteType, filter = T.NearestFilter, wrap = T.ClampToEdgeWrapping, mips = false } = {}) { const t = new T.DataTexture(a, w, h, format, type); t.magFilter = filter; t.minFilter = mips ? T.LinearMipmapLinearFilter : filter; t.generateMipmaps = mips; t.wrapS = t.wrapT = wrap; t.needsUpdate = true; return t }

// ---------------------------------------------------------------- числа
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
export const col = h => new T.Vector3(...lin(h))
export const V = (x, y, z) => new T.Vector3(x, y, z)
export const sunDir = (az, el) => { const a = az * Math.PI / 180; const e = el * Math.PI / 180; return V(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)) } // азимут от севера по часовой

// ---------------------------------------------------------------- свет: общие для всех материалов величины. Цвета света ставит год (years.js)
export const U = {
  uEye: { value: V(0, 0, 0) }, uSun: { value: V(0, 1, 0) }, uTime: { value: 0 }, uPx: { value: 0.001 }, uSh: { value: null }, uShM: { value: new T.Matrix4() }, uShR: { value: new T.Vector2() },
  uBrush: { value: null }, uDaub: { value: null }, uFluff: { value: null }, uClip: { value: -1e4 },
  uThru: { value: 0 }, uMurk: { value: 0 }, uMoist: { value: 0 }, uCalm: { value: 0 }, uAura: { value: new T.Vector4(0, 0, 0, 20) },      // против солнца: как просвечивают листва и солома; насколько больше обычного закрыто тучами; лежит ли туман и на воде, пряча в себе следы кисти; сияние воздуха вокруг солнца и насколько оно узкое (svet.js)
  uSunC: { value: V(4, 2.5, 1) }, uSkyC: { value: V(0.38, 0.46, 0.9) }, uLowC: { value: V(0.34, 0.24, 0.17) }, uHazeA: { value: V(0.46, 0.52, 0.7) }, uHazeB: { value: V(1.1, 0.76, 0.44) }, uHaze: { value: new T.Vector3(60, 520, 0.92) }, uShade: { value: 0.2 }, uSail: { value: new T.Vector2(0.31, 0.12) },
  uFine: { value: 0 }, uDome: { value: null },      // подробности вблизи (вид beauty) и готовая картинка неба
  uEve: { value: 0 }, uDrift: { value: 0 },      // закат на небе от 0 до 1 и на сколько радиан уплыли облака (nebo.js)
  uSkyD: { value: Array.from({ length: 14 }, () => new T.Vector3()) }, uSkyE: { value: Array.from({ length: 14 }, () => new T.Vector3()) }, uCover: { value: new T.Vector2() },      // краски неба днём и вечером, сколько туч прибавить у горизонта и над головой (years.js)
  uFlash: { value: new T.Vector4() }, uBolt: { value: new T.Vector4(1, 1, 1, 5.5) }, uDawn: { value: V(0, 1, 0) },      // вспышка за тучами: азимут, высота, сила, ширина; uBolt: её оттенок (единицы это отсвет пушек, зарницы холоднее) и как быстро она слабеет вверх; где солнце на небе: обычно там же, где uSun, но между годами идёт своим ходом (perehod.js)
  uSumrak: { value: new T.Vector4(0, 1, 0, 0) }, uVeter: { value: 0 },      // край тени от тучи, которая наползает на деревню: куда идёт (x, z), докуда дошёл, насколько размыт, метры (ноль: тени нет); порыв ветра перед грозой в траве, листве и дыме (horovod.js)
  uTucha: { value: new T.Vector4(0, 0, 0, 0) }, uTuchaB: { value: new T.Vector4(0, 0, 0, 0) },      // гроза вдали (strokes.js, heaven)
  uKrugi: { value: Array.from({ length: 6 }, () => new T.Vector4()) },      // круги на пруду от первых капель: x, z, сколько секунд расходятся, сила (ноль: круга нет). Нужны только воде (village.js, POND_F)
  // зима: 1 снег лежит, uLamp свет в окнах, uFall густота снегопада, uDrop насколько снег уже снесло и насколько он упал. uPetal: 1, это уже не снег, а лепестки; uJump: на сколько метров переставили камеру, чтобы летящее не дёрнулось; uGust: ветер метели, на нём хлопья вытягиваются в штрихи (sad.js)
  uSnow: { value: 0 }, uLamp: { value: 0 }, uFall: { value: 0 }, uDrop: { value: new T.Vector3() }, uPetal: { value: 0 }, uJump: { value: new T.Vector3() }, uGust: { value: new T.Vector3() }, uEarth: { value: new T.Vector3(1.36, 1.10, 1.14) },
  // выбор: деревня в тени тучи (uGloom от 0 до 1), а на нескольких местах солнце (choice.js). uAsk: x, z, радиус, сила, пятое без лучей; uAskY: высота земли там; uBeam: насколько видны лучи, uRay: откуда они падают
  uGloom: { value: 0 }, uAsk: { value: [0, 1, 2, 3, 4].map(() => new T.Vector4(0, 0, 1, 0)) }, uAskY: { value: new T.Vector4() }, uBeam: { value: 0 }, uRay: { value: V(0, 1, 0) },
  // дерево падает (listy86.js): x и z комля, куда валится (угол на карте), насколько уже наклонилось. uFells: сколько их сейчас падает, ноль ничего не стоит
  uFell: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0)) }, uFells: { value: 0 },
  // живой огонь (ogon.js): место и сила, цвет; uFires: сколько их сейчас горит, ноль почти ничего не стоит
  // туман по низинам: на какой высоте лежит, какой толщины, густота. Ноль: его нет
  // uClear: на сколько метров вокруг глаз тумана нет вовсе, чтобы в метели была видна ветка у самого лица (sad.js)
  uMist: { value: new T.Vector4(0, 1, 0, 0) }, uClear: { value: 0 },
  // uGate: ворота между огнём и двором, от их столбов на снегу лежат тени: x, z середины, сила
  // uWall: стена избы, за которой горит огонь: середина окна и сила; uWallN: куда смотрит нутро избы (x, z), полширины и полвысоты окна. Наружу свет выходит только через окно
  uWall: { value: new T.Vector4(0, 0, 0, 0) }, uWallN: { value: new T.Vector4(0, 1, 0.4, 0.5) }, uGate: { value: new T.Vector4(0, 0, 0, 0) }, uFires: { value: 0 }, uFireP: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 0, 0)) }, uFireC: { value: [0, 1, 2, 3].map(() => new T.Vector3(1, 0.42, 0.12)) },
  // uFireK: как гаснет свет этого огня. Первое: насколько он размазан вблизи; второе: единица на квадрат расстояния, за которым он быстро пропадает, ноль без предела; третье и четвёртое: огонь стоит на столе, насколько он выше доски и на сколько метров вокруг доска закрывает землю под собой, ноль стола нет
  uFireK: { value: [0, 1, 2, 3].map(() => new T.Vector4(0.30, 0, 0, 0)) }
}
// Два года в одном кадре (oblet.js): свет, тень, небо и погода у каждого свои, остальное общее.
//   const winter = garb(); wear(twin(winter))      // дальше пишут уже в копию, зима не тронута
//   dressed(winter, () => old.draw())              // надеть, нарисовать, вернуть как было
const OWN = ['uSun', 'uSunC', 'uSkyC', 'uLowC', 'uHazeA', 'uHazeB', 'uHaze', 'uShade', 'uSail', 'uSh', 'uShM', 'uShR', 'uClip', 'uDome', 'uEve', 'uDrift', 'uSkyD', 'uSkyE', 'uCover', 'uDawn', 'uSnow', 'uLamp', 'uFall', 'uPetal', 'uEarth']
const copy = v => Array.isArray(v) ? v.map(copy) : v?.clone && !v.isTexture ? v.clone() : v
export const garb = () => Object.fromEntries(OWN.map(k => [k, U[k].value]))
export const twin = g => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, copy(v)]))
export const wear = g => { for (const k in g) U[k].value = g[k] }
export const dressed = (g, f) => { const mine = garb(); wear(g); f(); Object.assign(g, garb()); wear(mine) }

// поваленное дерево: точка P вместе со всем деревом поворачивается вокруг комля B. Одно и то же для ствола, веток и листвы
export const TIP = /* glsl */`uniform vec4 uFell[8]; uniform int uFells;
vec3 tip(vec3 P, vec3 B) { for (int i = 0; i < 8; i++) { if (i >= uFells) break; vec4 F = uFell[i]; if (abs(F.x - B.x) + abs(F.y - B.z) > .06) continue; vec3 D = vec3(cos(F.z), 0., -sin(F.z)), q = P - B; float h = dot(q, D), c = cos(F.w), s = sin(F.w); return B + q + D * (h * c + q.y * s - h) + vec3(0., q.y * c - h * s - q.y, 0.); } return P; }`

export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uEye, uSun, uSunC, uSkyC, uLowC, uHazeA, uHazeB, uHaze; uniform vec2 uSail; uniform float uTime, uPx, uShade, uClip, uFine, uGloom, uBeam, uEve, uDrift, uSnow, uLamp, uFall, uPetal, uClear; uniform vec3 uDrop, uJump, uGust, uEarth, uDawn; uniform vec4 uAsk[5], uAskY, uFireP[4], uAura; uniform float uThru, uMurk, uMoist, uCalm, uVeter; uniform vec4 uSumrak; uniform vec3 uFireC[4]; uniform vec4 uFireK[4]; uniform int uFires; uniform vec4 uGate, uMist, uWall, uWallN; uniform vec3 uRay; uniform sampler2DShadow uSh; uniform mat4 uShM; uniform vec2 uShR; uniform sampler2D uBrush, uDaub, uFluff, uDome;
#define sat(x) clamp(x, 0., 1.)
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(vec3(.04045), c)); }
vec3 toS(vec3 c) { c = sat(c); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(vec3(.0031308), c)); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h13(float p) { vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= .5; } return s / .97; }
uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 daub(vec2 p, float d) { float l = max(log2(d / 34.), 0.), f = floor(l), t = smoothstep(.35, .65, l - f), s = 8. * exp2(f); mat2 R = mat2(.97, -.24, .24, .97); return mix(texture(uDaub, R * p / s + f * .37).rgb, texture(uDaub, R * p / (s * 2.) + (f + 1.) * .37).rgb, t); }
vec3 rot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
#ifdef IZBA
// пустая изба (izba.js): солнце попадает сюда только сквозь щели забитого окна. uOkno: середина окна, полширины; uOknoN: куда смотрит нутро (x, z), полвысоты, половина длины доски; uDoski: доски, влево и вверх от середины окна, наклон, полширины
uniform vec4 uOkno, uOknoN, uDoski[5], uGlaz, uVhod;
// Пока камера на улице, комнату видно только сквозь первое окно. uVhod: его середина и полширины; uGlaz: глубина его плоскости в точке экрана, четвёртое: мы снаружи. Комната прижата к этой плоскости (sunk), поэтому ни стены самой избы, ни солома крыши её не закрывают
bool hid(vec3 P) { if (uGlaz.w < .5) return false; vec3 F = vec3(uOknoN.x, 0., uOknoN.y), v = P - uEye, q = uEye + v * (dot(uVhod.xyz - uEye, F) / dot(v, F)) - uVhod.xyz; return abs(dot(q.xz, vec2(F.z, -F.x))) > uVhod.w || abs(q.y) > uOknoN.z + .02; }
vec4 sunk(vec4 p) { if (uGlaz.w > .5) p.z = dot(uGlaz.xyz, p.xyw) - .004 * (p.w - p.z); return p; }
float gate(vec2 a, float s) { float v = smoothstep(s, -s, abs(a.x) - uOkno.w) * smoothstep(s, -s, abs(a.y) - uOknoN.z); for (int i = 0; i < 5; i++) { vec4 b = uDoski[i]; if (b.w <= 0.) continue; vec2 d = a - b.xy, r = vec2(cos(b.z), sin(b.z)); v *= 1. - smoothstep(s, -s, abs(dot(d, vec2(-r.y, r.x))) - b.w) * smoothstep(s, -s, abs(dot(d, r)) - uOknoN.w); } return v; }
float crack(vec3 p) { vec3 F = vec3(uOknoN.x, 0., uOknoN.y); float k = dot(uSun, F); if (k < .02) return 0.; float t = dot(uOkno.xyz - p, F) / k; if (t < 0.) return 1.; vec3 q = p + uSun * t - uOkno.xyz; return gate(vec2(dot(q.xz, vec2(F.z, -F.x)), q.y), .003 + .010 * t); }
float sunAt(vec3 p) { return crack(p); }
float sunSoft(vec3 p, float r) { return crack(p); }
#else
float sunAt(vec3 p) { vec3 q = (uShM * vec4(p, 1.)).xyz; vec2 e = abs(q.xy - .5); return max(e.x, e.y) < .499 && q.z < 1. ? texture(uSh, q) : 1.; }
float sunSoft(vec3 p, float r) { vec3 q = (uShM * vec4(p, 1.)).xyz; vec2 e = abs(q.xy - .5); if (max(e.x, e.y) > .495 || q.z > 1.) return 1.; float s = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(uSh, vec3(q.xy + vec2(x, y) * uShR * r, q.z)); return s / 9.; }
#endif
vec3 airy(vec3 v) { float s = pow(sat(dot(normalize(v.xz), normalize(uDawn.xz)) * .5 + .5), 2.); vec3 a = mix(uHazeA, uHazeB, s); return uAura.r > 0. ? a + uAura.rgb * pow(sat(dot(normalize(v), uDawn)), uAura.w) : a; }
// сколько тумана по пути взгляда: он тем реже, чем выше над uMist.x
float mistTo(vec3 v, float L) { float a = max((uEye.y - uMist.x) / uMist.y, 0.), b = max((uEye.y + v.y * L - uMist.x) / uMist.y, 0.), m = abs(b - a) < .01 ? exp(-a) : (exp(-a) - exp(-b)) / (b - a); return 1. - exp(-uMist.z * max(L - uClear, 0.) * m); }
// небо за туманом. В метели и в оттепели (uClear) оно закрывается и открывается вместе с деревней, а не раньше неё
float skyMist(vec3 d) { return mistTo(d, uClear > 0. ? 60. : 900.); }
vec3 curve(vec3 c) { return 1.06 * (1. - exp(-c * 1.18)); }
vec3 dome(vec3 d) { vec3 c = textureLod(uDome, vec2(atan(d.x, -d.z) / 6.283185 + .5, (asin(clamp(d.y, -1., 1.)) + .15) / 1.7208), 0.).rgb; return uMist.z < 1e-5 ? c : mix(c, toS(curve(airy(d))), skyMist(d)); }
// тени облаков медленно плывут над деревней. Во время выбора туча закрывает всё, кроме освещённых мест: gLit запоминает, насколько светло именно здесь
float gLit = 0.;
float cloud(vec2 p) {
#ifdef IZBA
  return 1.;
#endif
  float n = textureLod(uFluff, p / 540. + vec2(uTime * -.0016, uTime * .0005) + uSail, 0.).r, c = mix(1., uShade, smoothstep(.52 - uMurk, .62 - uMurk, n)); if (uSumrak.w > 0.) c *= mix(1., .10, smoothstep(-uSumrak.w, uSumrak.w, uSumrak.z - dot(p, uSumrak.xy) + 46. * (textureLod(uFluff, p / 210., 0.).g - .5))); if (uGloom < .001) return c;
  vec2 q = p + (textureLod(uFluff, p / 70., 0.).rg - .5) * 10.; gLit = 0.; for (int i = 0; i < 5; i++) { vec4 a = uAsk[i]; gLit = max(gLit, a.w * (1. - smoothstep(a.z * .70, a.z * 1.12, length(q - a.xy)))); } return mix(mix(c, .07, uGloom), 1.30, sat(gLit * uGloom)); }
vec3 haze(vec3 c, vec3 P) { vec3 v = P - uEye; float d = length(v), h = (1. - exp(-max(d - uHaze.x, 0.) / uHaze.y)) * uHaze.z; if (uMist.z > 1e-5) h = 1. - (1. - h) * (1. - mistTo(v / d, d) * (uClear > 0. ? 1. : (.80 + .40 * textureLod(uFluff, P.xz / 46. + uTime * .004, 0.).r) * (1. - .10 * uMoist))); return mix(c, airy(v), sat(h)); }
const vec3 SNOW = vec3(.76, .81, .89);
// краска: один цвет на мазок, свет солнца, свет неба, лёгкий разнобой тона и тепла от мазка к мазку
// склоны к солнцу освещаем не сильнее, чем в полтора раза ярче ровной земли: иначе трава и глина на них золотые, как крыши
// насколько солнце вообще светит: в тумане перед рассветом и ночью тени от него нет
float sunny() { return sat(uSunC.r * .9); }
float slopeSun(vec3 n) { return .42 / max(dot(n, uSun), .42); }
// костёр, фонарь, печь: чем дальше, тем слабее; отвернувшееся от огня остаётся тёмным
float pane(vec3 P, vec3 F) { if (uWall.w < .01) return 1.; float a = dot(P.xz - uWall.xz, uWallN.xy), b = dot(F.xz - uWall.xz, uWallN.xy); if (a > .30) return 1.; a = min(a, -.01); vec3 q = mix(P, F, -a / (b - a)) - uWall.xyz; float x = abs(dot(q.xz, vec2(-uWallN.y, uWallN.x))), y = abs(q.y), k = .03 + .10 * min(-a, 3.); return mix(1., smoothstep(k, -k, x - uWallN.z) * smoothstep(k, -k, y - uWallN.w) * (.35 + .65 * smoothstep(.02, .05, min(x, abs(q.y - .16)))), uWall.w); }
float posts(vec3 P, vec3 F) { if (uGate.w < .01 || (P.x - uGate.x) * (F.x - uGate.x) > 0.) return 1.; float t = (uGate.x - P.x) / (F.x - P.x), y = mix(P.z, F.z, t) - uGate.y, s = 1.; float a = abs(y); for (int i = 0; i < 5; i++) { float k = i == 0 ? .12 : i == 1 ? 2.26 : i == 2 ? 2.60 : i == 3 ? 4.5 : 6.3, r = i == 2 ? .15 : .06; s = min(s, smoothstep(r * .3, r + .10 + .25 * t, abs(a - k)) + .12); } return mix(1., min(s, 1.), uGate.w); }
float board(vec3 l, vec4 K) { float a = l.y - K.z; return K.z < .001 || a < .01 ? 1. : mix(1., smoothstep(K.w * .85, K.w * 1.35, length(l.xz) * K.z / l.y), smoothstep(.01, .05, a)); }
vec3 fires(vec3 n, float ao, vec3 P) { vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { if (i >= uFires) break; vec4 F = uFireP[i]; vec3 l = F.xyz - P; float d = dot(l, l); s += uFireC[i] * F.w * (.03 + .97 * sat(dot(n, l) / sqrt(d) * .88 + .12)) / (d + uFireK[i].x) / (1. + d * uFireK[i].y) * board(l, uFireK[i]) * posts(P, F.xyz) * pane(P, F.xyz); } return s * mix(.45, 1., ao); }
vec3 paint(vec3 alb, vec3 n, float vis, float ao, vec2 j, vec3 P) {
  vec3 E = uSunC * (sat(dot(n, uSun)) * vis) + mix(uLowC, uSkyC, n.y * .5 + .5) * ao * (1. + uGloom * mix(vec3(-.30, -.26, -.16), vec3(1.10, .62, .16), sat(gLit))); if (uThru > .001) E += uSunC * (uThru * vis * ao * pow(sat(dot(normalize(P - uEye), uSun)), 4.)); if (uFires > 0) E += fires(n, ao, P); vec3 c = alb * E * (.80 + .40 * j.x); c *= mix(vec3(1.15, .97, .80), vec3(.86, .99, 1.22), j.y); return toS(curve(haze(c, P))); }
`
// мазок: лежит вдоль направления X, шириной поперёк, один цвет на весь мазок. corner: угол прямоугольника от -1 до 1.
// Слово flat у цвета не ставить: из-за него браузер в Windows прогоняет каждый мазок через лишнюю ступень видеокарты, а цвет у всех углов и так один.
export const DAB_V = /* glsl */`
int dabId() { return gl_VertexID >> 2; }
vec2 dabCorner() { int k = gl_VertexID & 3; return vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); }
out vec2 vUv; out vec4 vC; out float vT, vS;
// brush.png: сверху шестнадцать мазков, снизу штампы тонкой кисти по четыре в ряд (kist.py). stamp: какой ряд брать, -1 обычный мазок
float stamp = -1.;
vec2 cell(float k, vec2 uv) { uv = mix(vec2(.012), vec2(.988), uv); return stamp < 0. ? (vec2(mod(k, 4.), floor(k / 4.)) + uv) * vec2(.25, .0681818) : vec2((mod(k, 4.) + uv.x) * .25, .2727273 + (stamp + uv.y) * .1818182); }
void put(vec2 corner, vec3 A, vec3 X, vec3 N, float len, float wid, float face, float lift, float rnd, vec3 S) {
  vec3 E = uEye - A; float d = length(E); E /= max(d, .001); wid = max(wid, uPx * d * 1.35); vec3 Y = normalize(cross(N, X)), Yv = normalize(cross(E, X)); Y = normalize(mix(Y, Yv * (dot(Y, Yv) < 0. ? -1. : 1.), face)); vec3 P = A + X * (corner.x * len) + Y * (corner.y * wid) + E * lift + S;
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); float k = floor(fract(rnd * 91.7) * 16.); vec2 uv = corner * .5 + .5; if (fract(rnd * 37.3) > .5) uv.y = 1. - uv.y; vUv = cell(k, uv); vS = step(0., stamp); vT = corner.x * .5 + .5;
  // в метели тон мазка гаснет вместе с самой вещью, иначе в тумане остаётся крапина от каждой кроны
  if (uClear > 0. || uMoist > 0.) { float fog = mistTo(normalize(P - uEye), distance(P, uEye)); vS *= 1. - fog; vT = mix(vT, .741, fog); } }
void none() { gl_Position = vec4(2., 2., 2., 1.); vUv = vec2(0.); vC = vec4(0.); vT = vS = 0.; }
`
export const DAB_F = /* glsl */`in vec2 vUv; in vec4 vC; in float vT, vS; out vec4 o;
void main() { vec4 b = texture(uBrush, vUv); if (b.r < .22) discard; vec3 c = vC.rgb * mix(.90 + .20 * b.g, .52 + .96 * b.g, vS) * mix(vec3(1.), mix(vec3(1.07, 1., .88), vec3(.93, 1., 1.10), b.b), vS); o = vec4(c * mix(1. - vC.a, 1. + vC.a * .35, vT), smoothstep(.22, .62, b.r)); }`
export const LAY = { side: T.DoubleSide, alphaToCoverage: true }

// ---------------------------------------------------------------- материал, его двойник для тени и двойник для отражения в пруду
export const mat = (vert, frag, { uniforms = {}, side = T.DoubleSide, ...rest } = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...uniforms }, vertexShader: HEAD + vert, fragmentShader: HEAD + frag, side, ...rest })
export const depth = (vert, { uniforms = {}, cut = false } = {}) => mat(vert, cut ? 'in vec2 vUv; out vec4 o; void main() { if (texture(uBrush, vUv).r < .22) discard; o = vec4(1.); }' : 'out vec4 o; void main() { o = vec4(1.); }', { uniforms, colorWrite: false })
export const mirror = (vert, frag, o = {}) => mat(vert, frag, { ...o, defines: { MIRROR: 1 } })

/** собрать программы заранее. Видеокарта делает это сама, пока идут кадры; если спросить готовую картинку сразу, страница замирает и ждёт */
export async function programs (renderer, meshes, scene, camera) { const seen = new Set(); for (const o of meshes) { const m = o.material; const k = m.vertexShader + m.fragmentShader + JSON.stringify(m.defines || 0); if (seen.has(k)) continue; seen.add(k); await renderer.compileAsync(o, camera, scene) } }

// тень солнца считается один раз на всю деревню, для неё отдельная облегчённая сцена. Граней в ней четыре с лишним миллиона: с pause рисуем её частями, по кадру на часть, иначе небо между годами на секунду замирает
const SLICE = 25e4; const copies = o => o.geometry.isInstancedBufferGeometry ? Math.max(1, o.geometry.instanceCount) : 1
// into: рисовать в готовую карту, а не заводить новую: её пересчитывают каждый кадр, пока солнце идёт по небу (proezd.js)
export async function shadowMap (renderer, scene, box, size, pause = null, sun = U.uSun.value, into = null) {
  const d = into?.depthTexture || new T.DepthTexture(size, size, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; const rt = into || new T.WebGLRenderTarget(size, size, { depthTexture: d, format: T.RedFormat, type: T.UnsignedByteType })
  const c = new T.OrthographicCamera(); const mid = box.getCenter(V(0, 0, 0)); c.position.copy(mid).addScaledVector(sun, 600); c.up.set(0, 1, 0); c.lookAt(mid); c.updateMatrixWorld(); const inv = c.matrixWorld.clone().invert(); const b = new T.Box3()
  for (let i = 0; i < 8; i++) b.expandByPoint(V(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv)); c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = 1; c.far = -b.min.z; c.updateProjectionMatrix(); c.matrixWorldInverse.copy(inv)
  // куски: сетка, с какой вершины, сколько. Большие кроны делим и внутри
  const all = []; scene.traverse(o => { if (o.isMesh) all.push(o) }); if (pause) await programs(renderer, all, scene, c); const auto = renderer.autoClear; const bits = []
  for (const o of all) { const g = o.geometry; const { start, count } = g.drawRange; const many = Math.min(count, g.index ? g.index.count : Infinity); const part = pause && g.index ? Math.max(1, Math.floor(SLICE / copies(o) / 2)) * 6 : Infinity; let at = 0; do { bits.push([o, start + at, Math.min(part, many - at)]); at += part } while (at < many) }
  const faces = ([o, , n]) => n / 3 * copies(o); const whole = all.map(o => ({ ...o.geometry.drawRange }))
  for (let k = 0; k < bits.length;) {
    const from = k; let n = 0; for (const o of all) o.visible = false; do { const [o, start, count] = bits[k]; o.visible = true; if (pause) o.geometry.setDrawRange(start, count); n += faces(bits[k++]) } while (k < bits.length && (!pause || n + faces(bits[k]) <= SLICE)); const was = U.uSh.value
    U.uEye.value.copy(c.position); U.uPx.value = 0; U.uSh.value = null; renderer.setRenderTarget(rt); if (!from) renderer.clear(); renderer.autoClear = false; renderer.render(scene, c); renderer.autoClear = auto; renderer.setRenderTarget(null); U.uSh.value = was      // мазки развёрнуты к солнцу, а не к зрителю
    if (pause) { all.forEach((o, i) => o.geometry.setDrawRange(whole[i].start, whole[i].count)); await pause() }
  }
  U.uSh.value = d; U.uShM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(inv); U.uShR.value.set(1 / (c.right - c.left), 1 / (c.top - c.bottom)); return rt
}

// ---------------------------------------------------------------- сетки
export function still (geo, m, order = 10) { const o = new T.Mesh(geo, m); o.matrixAutoUpdate = false; o.frustumCulled = false; o.renderOrder = order; return o }
// Мазок это четыре вершины подряд: какой он по счёту и какой у вершины угол, видеокарта узнаёт из номера вершины (dabId, dabCorner).
// Размножать копиями один прямоугольник нельзя: видеокарты AMD считают такие копии в несколько раз медленнее.
const LONG = 131072; let chain = null
export function links () { if (!chain) { const a = new Uint32Array(LONG * 6); for (let i = 0, k = 0, v = 0; i < LONG; i++, v += 4) { a[k++] = v; a[k++] = v + 1; a[k++] = v + 2; a[k++] = v; a[k++] = v + 2; a[k++] = v + 3 } chain = new T.BufferAttribute(a, 1) } return chain }
export const span = (g, count, from = 0) => { if (from + count > LONG) throw new Error(`мазков больше, чем помещается: ${from + count}`); g.setDrawRange(from * 6, count * 6) }
export function quads (count, from = 0, copies = 1) { const g = new T.InstancedBufferGeometry(); g.setIndex(links()); span(g, count, from); g.instanceCount = copies; return g }
// таблица чисел для видеокарты: по четыре числа в клетке, 256 или 1024 клетки в строке
export function table (a, wide = 256) { const h = Math.max(1, Math.ceil(a.length / 4 / wide)); const whole = a instanceof Uint32Array; const o = new (whole ? Uint32Array : Float32Array)(wide * h * 4); o.set(a); const t = new T.DataTexture(o, wide, h, whole ? T.RGBAIntegerFormat : T.RGBAFormat, whole ? T.UnsignedIntType : T.FloatType); t.internalFormat = whole ? 'RGBA32UI' : 'RGBA32F'; t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t }

// много отдельных мазков, которые стоят на своих местах: плетни, дальний лес
export class Dabs {
  constructor () { this.p = []; this.d = []; this.n = []; this.c = [] }
  add (x, y, z, dx, dy, dz, nx, ny, nz, len, wid, c, rnd, ao = 1) { this.p.push(x, y, z, rnd); this.d.push(dx, dy, dz, len); this.n.push(nx, ny, nz, wid); this.c.push(c[0], c[1], c[2], ao) }
  // участками, чтобы не рисовать то, что за кадром. Все числа лежат в одной таблице: по четыре клетки на мазок
  tiles (make, order, key) {
    const n = this.p.length / 4; const by = new Map(); for (let i = 0; i < n; i++) { const k = key(this.p[i * 4], this.p[i * 4 + 2]); if (!by.has(k)) by.set(k, []); by.get(k).push(i) }
    const a = new Float32Array(n * 16); let at = 0; const parts = [...by.values()].map(L => {
      const box = new T.Box3(); let far = 0; const from = at; for (const i of L) { box.expandByPoint(V(this.p[i * 4], this.p[i * 4 + 1], this.p[i * 4 + 2])); far = Math.max(far, this.d[i * 4 + 3]); [this.p, this.d, this.n, this.c].forEach((s, q) => { for (let j = 0; j < 4; j++) a[at * 16 + q * 4 + j] = s[i * 4 + j] }); at++ }
      return { from, n: L.length, ball: box.getBoundingSphere(new T.Sphere()), far }
    })
    const material = make(table(a, 1024)); return parts.map(q => { const g = quads(q.n, q.from); g.boundingSphere = q.ball; g.boundingSphere.radius += q.far * 1.5; const m = still(g, material, order); m.frustumCulled = true; return m })
  }
}

// ---------------------------------------------------------------- экранный проход
export const TRI = new T.BufferGeometry(); TRI.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const flatCam = new T.Camera()
export class Pass { constructor (frag, uniforms) { this.m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...uniforms }, vertexShader: 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: HEAD + 'in vec2 vUv; out vec4 o;' + frag, depthTest: false, depthWrite: false }); this.u = this.m.uniforms; this.s = new T.Scene(); const q = new T.Mesh(TRI, this.m); q.frustumCulled = false; this.s.add(q) } run (renderer, to = null) { renderer.setRenderTarget(to); renderer.render(this.s, flatCam); renderer.setRenderTarget(null) } }
export function full (frag, uniforms, order) { const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, uInv: { value: new T.Matrix4() }, ...uniforms }, depthWrite: false, vertexShader: HEAD + 'in vec3 position; uniform mat4 uInv; out vec3 vD; void main() { vec4 a = uInv * vec4(position.xy, 1., 1.); vD = a.xyz / a.w - uEye; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: HEAD + 'in vec3 vD; out vec4 o;' + frag }); const s = new T.Mesh(TRI, m); s.frustumCulled = false; s.renderOrder = order; s.onBeforeRender = (r, sc, cam) => { m.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); m.uniformsNeedUpdate = true }; return s }
export const target = (w, h, samples = 4, depth = true) => new T.WebGLRenderTarget(w, h, { samples, format: T.RGBAFormat, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...(depth ? { depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) } : {}) })

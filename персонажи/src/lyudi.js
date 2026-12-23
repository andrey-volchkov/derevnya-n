// Жители для сцены «Движка»: готовые тела, одежда поверх, краска в одной картинке на всех, запечённые движения. Как вставить, написано в ../README.md
import { DAB_F, DAB_V, LAY, T, U, mat, quads, still, table, tex } from '../../деревня/src/core.js'
import { ALIAS, COLORS } from './kraski.js'
import { Way, gait, ride, timing } from './put.js'

const V = (...a) => new T.Vector3(...a); const LIFT = 0.045; const CAPS = 22; const SHADE = 2 + CAPS * 2      // клеток на тень одного человека
const NECK = 4; const HEAD = 5      // номера костей в таблице
export const NEAR = { smooth: 1, beauty: 1.8 }

// Движения лежат в таблице: строка это кадр, в ней по три клетки на кость, у каждого занятия свои строки. Между кадрами переходим плавно.
// Мазки земли лежат чуть выше самой земли и чуть ближе к зрителю: человек по глубине придвинут так же, иначе лапти уходят под краску.
// iHead: куда повёрнута голова, вбок и вниз, и где у этого тела шея (высота, вперёд): вершины головы доворачиваются до движения, шея вполовину. Высота меньше нуля: это лежащий на возу, и первые два числа не голова, а уклон воза вперёд и вправо
// Обращения выписаны по одному: цикл по костям часть видеокарт считает неверно. iAct: первая строка занятия, сколько в нём кадров, какой сейчас, во сколько раз человек выше (меньше нуля: зеркально). iMix: то же для второго движения и сколько его подмешать. iFire: где ближний огонь и какой силы
const MESH_V = /* glsl */`uniform highp sampler2D uWalk; uniform float uHalf; in vec4 position, aN, aB, aW, iMan, iAct, iDye, iMix, iFire, iHead; in vec2 aU; out vec3 vP, vN; out vec2 vU, vR; out float vA; flat out vec3 vDye; flat out vec4 vFire; flat out float vFlip; int f0, f1; float ft;
vec4 row(int i, int k) { return mix(texelFetch(uWalk, ivec2(i * 3 + k, f0), 0), texelFetch(uWalk, ivec2(i * 3 + k, f1), 0), ft); }
void frame(vec3 a) { float f = mod(a.z, a.y); f0 = int(a.x) + int(f); f1 = int(a.x) + int(mod(floor(f) + 1., a.y)); ft = fract(f); }
vec4 line(ivec4 i, int k) { return row(i.x, k) * aW.x + row(i.y, k) * aW.y + row(i.z, k) * aW.z + row(i.w, k) * aW.w; }
void main() { frame(iAct.xyz); ivec4 i = ivec4(aB + .5); vec4 a = line(i, 0), b = line(i, 1), c = line(i, 2); if (iMix.w > 0.) { frame(iMix.xyz); a = mix(a, line(i, 0), iMix.w); b = mix(b, line(i, 1), iMix.w); c = mix(c, line(i, 2), iMix.w); }
  vec4 p = vec4(position.xyz * uHalf, 1.); vec3 N = aN.xyz, P = p.xyz; float h = dot(vec4(equal(i, ivec4(${HEAD}))), aW) + dot(vec4(equal(i, ivec4(${NECK}))), aW) * .5; if (h > 0. && iHead.z > 0.) { vec2 w = iHead.xy * h; float s = sin(w.x), k = cos(w.x), u = sin(w.y), v = cos(w.y); vec3 J = vec3(0., iHead.zw), r = P - J; r.yz = vec2(r.y * v - r.z * u, r.y * u + r.z * v); N.yz = vec2(N.y * v - N.z * u, N.y * u + N.z * v); r.xz = vec2(r.x * k + r.z * s, r.z * k - r.x * s); N.xz = vec2(N.x * k + N.z * s, N.z * k - N.x * s); P = J + r; }
  vec4 R = vec4(P, 1.); vec3 q = vec3(dot(a, R), dot(b, R), dot(c, R)) * abs(iAct.w), n = vec3(dot(a.xyz, N), dot(b.xyz, N), dot(c.xyz, N)); float s = sin(iMan.w), k = cos(iMan.w); vFlip = sign(iAct.w); q.x *= vFlip; n.x *= vFlip; if (iHead.z < 0.) q.y += iHead.x * q.z - iHead.y * q.x; vFire = iFire;
  float d = aN.w < .5 ? 16777215. : aN.w < 1.5 ? iDye.x : aN.w < 2.5 ? iDye.y : aN.w < 3.5 ? iDye.z : iDye.w; vDye = vec3(floor(d / 65536.), mod(floor(d / 256.), 256.), mod(d, 256.)) / 255.;
  vP = iMan.xyz + vec3(q.x * k + q.z * s, q.y, q.z * k - q.x * s); vN = vec3(n.x * k + n.z * s, n.y, n.z * k - n.x * s); vU = aU; vR = p.xy + p.z * .37; vA = position.w; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
  vec3 E = uEye - vP; float e = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(vP + E / e * min(.24, e * .2), 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
// Красится только серое и белёное: кожа, красная вышивка и дерево остаются как есть. С изнанки, под подолом, темно. Замятая складка изнанкой не считается: её нормаль смотрит на нас
const FIRE = /* glsl */`const vec3 FIRE = vec3(1., .40, .10);
float fireAt(vec3 n, vec3 l) { float d = dot(l, l); return (.28 + .72 * sat(dot(n, l) / sqrt(d) * .8 + .2)) / (d + .22); }
`
const MESH_F = FIRE + /* glsl */`uniform sampler2D uPic; in vec3 vP, vN; in vec2 vU, vR; in float vA; flat in vec3 vDye; flat in vec4 vFire; flat in float vFlip; out vec4 o;
void main() { vec3 n = normalize(vN), E = normalize(uEye - vP), k = texture(uDaub, vR / .95).rgb, c = texture(uPic, vU).rgb; float top = max(c.r, max(c.g, c.b)), ao = vA; c *= mix(vec3(1.), vDye, 1. - smoothstep(.20, .34, (top - min(c.r, min(c.g, c.b))) / max(top, .01))); if (gl_FrontFacing != (vFlip > 0.) && dot(n, E) < 0.) { n = -n; ao *= .4; c *= .7; }
  n = normalize(n + E * max(0., .05 - dot(n, E))); o = vec4(paint(toLin(c), n, sunSoft(vP + n * .10, .07) * cloud(vP.xz), mix(.34, 1., ao), mix(vec2(.5), k.rb, .55), vP), 1.); if (vFire.w > 0.) { vec3 q = toLin(o.rgb), l = vFire.xyz - vP; q += (1. - q) * (1. - exp(-toLin(c) * FIRE * vFire.w * fireAt(n, l) * mix(.5, 1., ao) * (.8 + .4 * k.r))); o.rgb = toS(q); } }`
// Рисуется после земли (62), а сами люди после неё (63, 64), поэтому на ноги тень не ложится.
// тень: прямоугольник на земле, внутри него для каждой точки ищем, заслонили ли ей солнце тело, рука или ведро. Один слой, без наложений
const SHADE_V = /* glsl */`uniform highp sampler2D uCaps; out vec3 vP; flat out int vRow; void main() { int row = gl_InstanceID, k = gl_VertexID & 3; vec2 q = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); vec4 c = texelFetch(uCaps, ivec2(0, row), 0), n = texelFetch(uCaps, ivec2(1, row), 0); vec3 L = normalize(vec3(uSun.x, 0., uSun.z)), S = vec3(-L.z, 0., L.x), P = c.xyz + L * (q.x * c.w) + S * (q.y * n.w); P.y += -(n.x * (P.x - c.x) + n.z * (P.z - c.z)) / n.y; vP = P; vRow = row; vec3 E = uEye - P; float d = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(P + E / d * min(clamp(.13 / max(E.y / d, .03), .3, 2.2), d * .3), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const SHADE_F = /* glsl */`uniform highp sampler2D uCaps; in vec3 vP; flat in int vRow; out vec4 o;
void main() { vec3 k = texture(uDaub, vP.xz / 1.1).rgb, P = vP + vec3(k.r - .5, 0., k.b - .5) * .045, X = normalize(vec3(-uSun.z, 0., uSun.x)), Y = cross(uSun, X); vec2 p = vec2(dot(P, X), dot(P, Y)); float s0 = dot(P, uSun), sh = 0., near = 0.; for (int i = 0; i < ${CAPS}; i++) { vec4 S = texelFetch(uCaps, ivec2(2 + i * 2, vRow), 0), R = texelFetch(uCaps, ivec2(3 + i * 2, vRow), 0); if (R.x <= 0.) break; vec2 ba = S.zw - S.xy; float h = sat(dot(p - S.xy, ba) / max(dot(ba, ba), 1e-6)), r = mix(R.x, R.y, h), s = mix(R.z, R.w, h) - s0; float d = length(p - S.xy - ba * h) - r, soft = .006 + .016 * max(s, 0.); sh = max(sh, (1. - smoothstep(-soft, soft, d)) * smoothstep(-.12, .0, s)); near = max(near, exp(-max(s, 0.) * 7. - max(d, 0.) * 14.)); }
  float vis = sunSoft(vP + vec3(0., .12, 0.), .1) * cloud(vP.xz); sh *= vis; vec3 c = mix(vec3(1.), vec3(.50, .56, .74), sh * (.86 + .14 * k.g)); c *= 1. - .30 * near; o = vec4(c, 1.); }`

// огонь факела: короткие мазки поднимаются от пакли, желтее внизу и рыжее наверху, несколько искр. Живёт по своим часам, поэтому горит, даже когда люди замерли
const DABS = 36; const REACH = 3.4
const FLAME_V = DAB_V + /* glsl */`uniform highp sampler2D uFires;
void main() { int i = dabId(), j = i % ${DABS}; vec4 F = texelFetch(uFires, ivec2(0, i / ${DABS}), 0), G = texelFetch(uFires, ivec2(1, i / ${DABS}), 0); if (F.w <= 0.) { none(); return; } vec3 r = h13(float(i) * 1.37 + 3.1), z = h13(float(i) * .73 + 9.7); bool spark = j > ${DABS - 5}; float t = fract(r.x + uTime * (spark ? .55 + .3 * r.y : 1.25 + .7 * r.y)), life = floor(r.x + uTime * (spark ? .55 + .3 * r.y : 1.25 + .7 * r.y)); z = h13(z.x * 91. + life * 3.7);
  float sway = sin(uTime * 7. + G.w * 40. + t * 5.) * .035 * t; vec3 A = F.xyz + vec3((z.x - .5) * .17 * (1. - .8 * t) + sway, .01 + t * (.36 + .20 * z.z), (z.y - .5) * .17 * (1. - .8 * t) + sway * .6) + G.xyz * t * t * .45; float len = .098 * (1. - .45 * t) * (.8 + .4 * z.z), wid = .050 * (1. - .74 * t) * (.8 + .4 * r.z); vec3 c = mix(mix(vec3(1., .90, .52), vec3(1., .62, .16), smoothstep(.0, .40, t + .25 * (z.x - .5))), vec3(.86, .22, .05), smoothstep(.40, .95, t));
  if (spark) { A = F.xyz + vec3((z.x - .5) * .5 * t + sway * 3., .1 + t * 1.25, (z.y - .5) * .5 * t) + G.xyz * t; len = .016; wid = .007; c = vec3(1., .60, .18); if (t > .8 * z.z + .2) { none(); return; } }
  vC = vec4(c, .06); put(dabCorner(), A, normalize(vec3((z.x - .5) * -.7 + sway * 4., 1., (z.y - .5) * -.7) + G.xyz * t), vec3(0., 0., 1.), len, wid, 1., .02, r.z, vec3(0.)); }`
// пятно света на земле под огнём: прибавляет ровно столько, на сколько земля посветлела бы. Днём его почти не видно
const GRID = 4; const WIDE = 3 + Math.ceil((GRID + 1) ** 2 / 4)      // пятно лежит сеткой по земле, высоты считает burn
const GLOW_V = /* glsl */`uniform highp sampler2D uFires; out vec3 vP; flat out vec4 vF; void main() { int c = gl_VertexID >> 2, i = c / ${GRID * GRID}, k = gl_VertexID & 3; c = c % ${GRID * GRID}; ivec2 g = ivec2(c % ${GRID}, c / ${GRID}) + ivec2(k == 1 || k == 2 ? 1 : 0, k > 1 ? 1 : 0); int h = g.y * ${GRID + 1} + g.x; vec4 F = texelFetch(uFires, ivec2(0, i), 0), G = texelFetch(uFires, ivec2(2, i), 0), H = texelFetch(uFires, ivec2(3 + h / 4, i), 0); h = h % 4; vF = F; if (F.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); vP = vec3(0.); return; } vec2 q = (vec2(g) / ${GRID}. * 2. - 1.) * ${REACH}; vec3 P = vec3(F.x + q.x, h < 1 ? H.x : h < 2 ? H.y : h < 3 ? H.z : H.w, F.z + q.y); vP = P; vec3 E = uEye - P; float d = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(P + E / d * min(clamp(.42 / max(dot(E, G.xyz) / d, .03), .5, 5.), d * .45), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const GLOW_F = FIRE + /* glsl */`in vec3 vP; flat in vec4 vF; out vec4 o; void main() { vec3 k = texture(uDaub, vP.xz / 1.1).rgb, l = vF.xyz - vP, a = vec3(.17, .15, .08) * (.7 + .6 * k.g), E = uSunC * uSun.y + uSkyC; float f = fireAt(vec3(0., 1., 0.), l + vec3(k.r - .5, 0., k.b - .5) * .3) * smoothstep(${REACH}, ${REACH} * .45, length(l.xz)); o = vec4(toS(curve(a * (E + FIRE * vF.w * f))) - toS(curve(a * E)), 1.); }`

const numbers = (w, h) => { const t = new T.DataTexture(new Float32Array(w * h * 4), w, h, T.RGBAFormat, T.FloatType); t.internalFormat = 'RGBA32F'; t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t }

const pack = h => parseInt(h.slice(1), 16)
export class Folk {
  /**
   * pk: разобранный lyudi.bin; picture: lyudi.jpg; land: земля «Движка» (высота в точке); list: кто где и что делает, метры карты:
   *   { who, act, way: [[x, y], ...], late }  идёт, несёт воду или мешок, бежит, косит по замкнутому кругу. stops: [{ at: [x, y], wait: 6 }, ...] где постоять и сколько секунд (для idti, tolpa, fakel)
   *   { who, act, at: [x, y], az, late }      сидит, стоит, разговаривает или замер на месте, az куда смотрит, градусы от севера по часовой; косарь по at ходит кругом радиусом 3 м
   * late: на сколько секунд впереди (сдвигает и место, и само движение), start: с какого метра тропы начать. Не обязательно: tall во сколько раз выше обычного (иначе у идущих чуть разный сам), gait какой походкой ходит, от 0 (иначе раздаются по очереди), glance: false не смотреть на ходу по сторонам, dye { top, low, hat, hair } краски, look номер набора красок, hold: замереть в этой точке движения, от 0 до 1 (тогда и идущего ставят по at), mirror: true зеркально (идущие и стоящие отражены через одного, false: не отражать), v скорость, м/с, lean: [вперёд, вправо] уклон воза, на котором он лежит (spit), bench на сколько метров середина лавки левее сидящего, false если он сел на чужую лавку. Толпу собирает crowd из put.js
   */
  constructor (pk, picture, land, list) {
    this.pk = pk; this.land = land; this.near = 1; this.on = true; this.meshes = []; this.caps = numbers(SHADE, list.length); const X = V(); const Y = V(); this.axes = [X, Y]; this.pic = tex(picture, { wrap: T.ClampToEdgeWrapping, aniso: 4 }); this.picture = picture
    const info = this.info = pk.head.lyudi; if (!info.move) { const a = pk.arr('dvizh').slice(); const k = info.reach / 32767; const w = info.bones.length * 12; for (const h of Object.values(info.who)) for (const { row, frames } of Object.values(h.acts || {})) for (let i = (row + 1) * w; i < (row + frames) * w; i++) a[i] += a[i - w]      // в файле лежит, на сколько кадр отличается от прошлого
      info.move = Float32Array.from(a, v => v * k) }
    this.table = table(info.move, info.bones.length * 3); const mesh = mat(MESH_V, MESH_F, { uniforms: { uWalk: { value: this.table }, uPic: { value: this.pic }, uHalf: { value: info.half } } }); this.mesh = mesh
    this.tally = {}; this.men = list.map((o, row) => this.man(o, row)); const need = {}; for (const m of this.men) for (const k of m.parts) need[k] = (need[k] || 0) + 1
    this.kinds = new Map(Object.entries(need).map(([name, count]) => { let from = 0; const lods = info.who[name].n.map(n => {
      const g = new T.InstancedBufferGeometry(); for (const [a, k] of [['position', 'p'], ['aN', 'n'], ['aU', 'u'], ['aB', 'B'], ['aW', 'w']]) g.setAttribute(a, pk.at(`${name}.${k}`)); g.setIndex(pk.at(name + '.i')); g.setDrawRange(from * 3, n * 3); from += n
      for (const k of EACH) { const a = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a) } g.instanceCount = 0; const q = still(g, mesh, 63); q.visible = false; return q }); this.meshes.push(...lods); return [name, { lods, n: [0, 0, 0] }] }))
    const s = mat(SHADE_V, SHADE_F, { uniforms: { uCaps: { value: this.caps } }, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); this.shade = still(quads(1, 0, list.length), s, 62); this.meshes.push(this.shade)
    this.fires = this.men.filter(m => m.fire); if (this.fires.length) { const n = this.fires.length; this.blaze = numbers(WIDE, n); const u = { uFires: { value: this.blaze } }; this.flame = still(quads(n * DABS), mat(FLAME_V, DAB_F, { ...LAY, uniforms: u }), 65); this.glow = still(quads(n * GRID * GRID), mat(GLOW_V, GLOW_F, { uniforms: u, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }), 62.5); this.meshes.push(this.glow, this.flame) }
  }
  man (o, row) {
    const kin = ALIAS[o.who] || { who: o.who }; const head = this.info.who[kin.who]; const name = o.act || 'idti'; const act = head && head.acts[name]; if (!act) throw new Error(`нет такого жителя или занятия: ${o.who}, ${o.act}`); const fixed = act.speed === 0 || o.hold !== undefined; if (fixed ? !o.at : !o.way && !o.at) throw new Error(`не сказано, где ${o.who}`)
    // соседи одного типа не копии: походка по очереди, рост чуть разный, половина отражена. Скорость от этого не меняется, поэтому расписание прежнее. Гриша всегда ходит своей обычной
    const live = o.hold === undefined && LIVE.includes(name); const own = live && kin.who === o.who; const kind = o.who + (name === 'fakel' ? name : ''); const nth = own ? this.tally[kind] = (this.tally[kind] ?? -1) + 1 : 0; const many = own ? gaits(head.acts, name === 'fakel' ? name : 'idti').length : 1; const gait_ = o.gait ?? nth; const mirror = o.mirror ?? (nth % many + Math.floor(nth / many)) % 2 > 0
    const sits = fixed; const tall = act.with === 'lavka' ? 1 : o.tall || (live ? 1 + TALL[nth % TALL.length] : 1); const thing = act.with === 'lavka' && o.bench === false ? null : act.with; const [x, y] = o.at || []; const ring = () => Array.from({ length: 12 }, (_, i) => { const a = Math.PI * 2 * i / 12 + (o.az || 0) * Math.PI / 180; return [x + 3 * Math.sin(a), y + 3 * Math.cos(a)] })
    const c = COLORS[kin.who]; const look = o.look ?? row; const dye = {}; Object.keys(c).forEach((k, i) => { dye[k] = c[k][(look * (i + 1) + (i * look >> 2)) % c[k].length] }); Object.assign(dye, kin.dye, o.dye)
    const caps = solids(head, this.info, thing, o.bench || 0); const way = sits ? null : Way.of(o.way || ring()); const speed = o.v || act.speed * (o.flock ? 1 : o.tall || 1); const rest = o.stops && head.acts[act.with === 'fakel' ? 'zhdet_fakel' : 'zhdet']; if (o.stops && !(rest && STOPS.includes(o.act || 'idti'))) throw new Error(`${o.who}, ${o.act}: на остановках стоять не умеет`)
    const m = { ...o, row, head, act, gait: gait_, neck: head.joints[HEAD], peer: 0, nod: 0, sits, tall, parts: thing ? [kin.who, thing] : [kin.who], way, speed, rest, go: sits ? 0 : 1, mix: 0, ph2: 0, back: o.back || 0, off: o.off || 0, own: o.flock && way ? way.beside(o.off || 0) : null, flip: mirror ? -1 : 1, fire: thing === 'fakel' ? { at: V(), lean: V(), k: 0, n: V() } : null, light: null, late: o.late || 0, dye: ['top', 'low', 'hat', 'hair'].map(k => pack(dye[k] || '#ffffff')), caps, at: V(), yaw: 0, ph: 0, ball: new T.Sphere(V(), head.H * tall * 0.75 + (thing && !sits ? 0.7 : 0.2)), d: 1, seen: true, home: o.at }; if (!fixed) m.act = this.walk(m, name); if (way) gait(m); m.stops = way && o.stops ? timing(m, this.info) : null; return m
  }
  /** каким движением этот человек делает name: у ходьбы, толпы и факела походок несколько, у каждого своя */
  walk (m, name) { const list = gaits(m.head.acts, name); return list[m.gait % list.length] }
  /** куда человек поглядывает на ходу: каждые несколько секунд выбирает, в какую сторону, чаще всего вперёд */
  peek (m, t) {
    const k = m.sits || m.glance === false || !PEEK.some(n => m.act === m.head.acts[n]) ? 0 : m.go; if (!k) { m.peer = m.nod = 0; return } const kid = m.head.H < 1.4 ? 1.35 : 1; const time = t / (2.6 + 1.9 * hash(m.row, 7)) + hash(m.row, 3) * 9; const i = Math.floor(time); const f = Math.min(1, (time - i) * 5); const e = f * f * (3 - 2 * f)
    const to = j => { const r = hash(m.row, j); return r < 0.40 ? 0 : (r < 0.70 ? -1 : 1) * (0.28 + 0.34 * hash(j, m.row)) }; const down = j => 0.16 * hash(m.row + 31, j) - 0.08; m.peer = k * kid * (to(i - 1) * (1 - e) + to(i) * e); m.nod = k * (down(i - 1) * (1 - e) + down(i) * e)
  }
  /** где человек в секунду t и в какой точке движения: одно вытекает из другого, поэтому ступни не скользят */
  where (m, t) {
    const time = t + m.late; const a = m.act; const turn = (x, n) => ((x % 1) + 1) % 1 * n
    if (m.sits) { m.ph = m.hold === undefined ? turn(time / a.time, a.frames) : turn(m.hold, a.frames); m.at.set(m.home[0], 0, -m.home[1]); m.yaw = Math.PI - (m.az || 0) * Math.PI / 180 } else {
      const d = m.stops ? ride(m, time) : time * m.speed; const q = m.along(d); m.way.at(q, m.at); m.yaw = m.way.yaw(q); m.ph = turn(m.steps(q) / (a.speed * a.time * m.tall), a.frames); if (m.rest) m.ph2 = turn(time / m.rest.time, m.rest.frames)
      if (m.flock) { const w = m.off + 0.12 * Math.sin(d / 4.3 + m.row * 1.9); m.at.x += w * Math.cos(m.yaw); m.at.z -= w * Math.sin(m.yaw) }
      if (m.mix > 0) { const b = this.info.bones.indexOf(m.plant); const p = a3.set(...m.head.joints[b]); this.joint(a, m.ph, b, p, a1).sub(this.joint(m.rest, m.ph2, b, p, a2)).multiplyScalar(m.mix * m.tall); const x = a1.x * m.flip; m.at.x += x * Math.cos(m.yaw) + a1.z * Math.sin(m.yaw); m.at.z += a1.z * Math.cos(m.yaw) - x * Math.sin(m.yaw) }      // опорная ступня остаётся на месте, качнётся тело
    }
    m.at.y = this.land.height(m.at.x, m.at.z) + LIFT; return m
  }
  update (t, eye, frustum) {
    const S = U.uSun.value; const [X, Y] = this.axes; X.set(-S.z, 0, S.x).normalize(); Y.crossVectors(S, X); const L = Math.hypot(S.x, S.z); const c = this.caps.image.data; const flat = S.y / L
    for (const m of this.men) {
      this.where(m, t); this.peek(m, t); const H = m.head.H * m.tall; const G = m.at; m.ball.center.copy(G); m.ball.center.y += H * 0.5; m.d = eye ? m.ball.center.distanceTo(eye) : 1; m.seen = !frustum || frustum.intersectsSphere(wider.set(m.ball.center, H * 0.5 / flat + 0.6)); if (!m.seen) continue
      // тень: каждая часть тела это палочка с толщиной, видимая со стороны солнца. Вдали хватает туловища, ног, головы и предмета
      let o = m.row * SHADE * 4; const n = this.slope(G.x, G.z); const long = H * 1.15 / flat; const x = -S.x / L * long * 0.44; const z = -S.z / L * long * 0.44; const out = m.caps.out; c.set([G.x + x, G.y + 0.01 - (n.x * x + n.z * z) / n.y, G.z + z, long * 0.56 + 0.35 + out, n.x, n.y, n.z, H * 0.62 + out], o); o += 8; const count = m.d < 48 * this.near ? m.caps.length : m.caps.few
      for (let i = 0; i < count; i++) { const [b0, p0, b1, p1, r0, r1] = m.caps[i]; this.point(m, b0, p0, a1); this.point(m, b1, p1, a2); c[o++] = a1.dot(X); c[o++] = a1.dot(Y); c[o++] = a2.dot(X); c[o++] = a2.dot(Y); c[o++] = r0; c[o++] = r1; c[o++] = a1.dot(S); c[o++] = a2.dot(S) } if (count < CAPS) c[o + 4] = 0
    }
    this.caps.needsUpdate = true; if (this.fires.length) this.burn()
  }
  /** огни: где каждый, куда его сносит ветром и ходом, кого он освещает. Список folk.fires: { fire: { at, k } }, k ноль, если факельщика не видно */
  burn () {
    const c = this.blaze.image.data; const time = U.uTime.value; let o = 0; for (const m of this.fires) { const f = m.fire; const on = m.seen && this.on; f.k = on ? 2.1 * (1 + 0.10 * Math.sin(time * 11 + m.row) + 0.07 * Math.sin(time * 17.3 + m.row * 3)) : 0; if (on) { this.point(m, this.info.bones.indexOf('prop_a'), TIP, f.at); f.lean.set(0.22 - Math.sin(m.yaw) * m.go * 0.5, 0, 0.10 - Math.cos(m.yaw) * m.go * 0.5); f.n.copy(this.slope(f.at.x, f.at.z)); for (let q = 0; q < (GRID + 1) ** 2; q++) c[o + 12 + q] = this.land.height(f.at.x + ((q % (GRID + 1)) / GRID * 2 - 1) * REACH, f.at.z + (Math.floor(q / (GRID + 1)) / GRID * 2 - 1) * REACH) + 0.03 } c.set([f.at.x, f.at.y, f.at.z, f.k, f.lean.x, 0, f.lean.z, m.row / 7 % 1, f.n.x, f.n.y, f.n.z, 0], o); o += WIDE * 4 } this.blaze.needsUpdate = true
    for (const m of this.men) { m.light = null; if (!m.seen) continue; let best = 0.05; for (const q of this.fires) { const k = q.fire.k / (q.fire.at.distanceToSquared(m.ball.center) + 0.5); if (k > best) { best = k; m.light = q.fire } } }
  }
  /** точка p покоя, привязанная к кости b, в мире */
  point (m, b, p, out) {
    this.joint(m.act, m.ph, b, p, out); if (m.mix > 0) out.lerp(this.joint(m.rest, m.ph2, b, p, a3), m.mix)
    const x = out.x * m.tall * m.flip; const y = out.y * m.tall; const z = out.z * m.tall; const s = Math.sin(m.yaw); const c = Math.cos(m.yaw); return out.set(m.at.x + x * c + z * s, m.at.y + y + (m.lean ? m.lean[0] * z - m.lean[1] * x : 0), m.at.z + z * c - x * s)
  }
  joint ({ row, frames }, ph, b, p, out) { const M = this.info.move; const bones = this.info.bones.length; const i = Math.floor(ph); const f = ph - i; const A = ((row + i % frames) * bones + b) * 12; const B = ((row + (i + 1) % frames) * bones + b) * 12; const q = k => { const g = j => M[A + k * 4 + j] * (1 - f) + M[B + k * 4 + j] * f; return g(0) * p.x + g(1) * p.y + g(2) * p.z + g(3) }; return out.set(q(0), q(1), q(2)) }
  slope (x, z) { const f = (a, b) => this.land.height(a, b); const e = 0.6; return norm.set(f(x - e, z) - f(x + e, z), 2 * e, f(x, z - e) - f(x, z + e)).normalize() }
  /** кого какой сеткой рисовать: чем дальше, тем легче */
  pick (near = this.near) {
    let any = 0; for (const k of this.kinds.values()) k.n.fill(0)
    for (const m of this.men) { if (!m.seen || !this.on) continue; any++; const l = m.d < 16 * near ? 0 : m.d < 48 * near ? 1 : 2; for (const name of m.parts) { const k = this.kinds.get(name); const side = name === 'lavka' && m.bench || 0; const { iMan, iAct, iDye, iMix, iFire, iHead } = k.lods[l].geometry.attributes; const i = k.n[l]++; iMan.setXYZW(i, m.at.x + side * Math.cos(m.yaw), m.at.y, m.at.z - side * Math.sin(m.yaw), m.yaw); iAct.setXYZW(i, m.act.row, m.act.frames, m.ph, m.tall * m.flip); iDye.setXYZW(i, ...m.dye); if (m.mix > 0) iMix.setXYZW(i, m.rest.row, m.rest.frames, m.ph2, m.mix); else iMix.setXYZW(i, 0, 1, 0, 0); if (m.light) iFire.setXYZW(i, m.light.at.x, m.light.at.y, m.light.at.z, m.light.k); else iFire.setXYZW(i, 0, 0, 0, 0); if (m.lean) iHead.setXYZW(i, m.lean[0], m.lean[1], -1, 0); else iHead.setXYZW(i, m.peer, m.nod, name === m.parts[0] && m.peer ? m.neck[1] : 0, m.neck[2]) } }
    for (const { lods, n } of this.kinds.values()) lods.forEach((q, i) => { const g = q.geometry; g.instanceCount = n[i]; q.visible = n[i] > 0; if (q.visible) for (const k of EACH) g.attributes[k].needsUpdate = true })
    this.shade.visible = any > 0; if (this.blaze) this.flame.visible = this.glow.visible = this.fires.some(m => m.fire.k > 0); return any
  }
  get triangles () { let n = 0; for (const m of this.meshes) if (m.visible) n += m.geometry.drawRange.count / 3 * m.geometry.instanceCount; return n }
  dispose () { for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose() } this.mesh.dispose(); this.shade.material.dispose(); if (this.blaze) { this.flame.material.dispose(); this.glow.material.dispose(); this.blaze.dispose() } this.table.dispose(); this.caps.dispose(); this.pic.dispose() }
}

const EACH = ['iMan', 'iAct', 'iDye', 'iMix', 'iFire', 'iHead']; const STOPS = ['idti', 'tolpa', 'fakel']; const TIP = V(0, 0.52, 0)
const LIVE = ['idti', 'tolpa', 'fakel', 'stoit', 'zhdet']; const PEEK = ['idti', 'tolpa', 'fakel', 'fakel_1', 'shag_1', 'shag_2', 'shag_3']; const TALL = [0, 0.030, -0.030, 0.045, -0.045, 0.015, -0.015]
const gaits = (all, name) => [all[name] || all.idti, ...(name === 'fakel' ? ['fakel_1'] : name === 'idti' || name === 'tolpa' ? ['shag_1', 'shag_2', 'shag_3'] : []).map(k => all[k]).filter(Boolean)]
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x) }
const a1 = V(); const a2 = V(); const a3 = V(); const norm = V(); const wider = new T.Sphere()
// палочки с толщиной для тени. Первыми идут те, без которых тень не узнать издали
function solids (h, info, thing, side) {
  const id = n => info.bones.indexOf(n); const at = (n, x = 0, y = 0, z = 0) => V(...h.joints[id(n)]).add(V(x, y, z)); const k = h.H / 1.72; const hc = V(...h.hc); const L = []; const add = (b0, p0, b1, p1, r0, r1) => L.push([id(b0), p0, id(b1), p1, r0 * k, r1 * k]); const link = (a, b, r0, r1) => { for (const s of 'lr') add(a + s, at(a + s), b + s, at(b + s), r0, r1) }
  add('pelvis', at('pelvis', 0, -0.02), 'spine_03', at('neck_01', 0, -0.10 * k, 0.01), 0.135, 0.130); add('head', hc.clone().add(V(0, -0.05 * k, 0.01)), 'head', hc.clone().add(V(0, 0.12 * k, -0.02)), 0.085, 0.085)
  if (h.skirt) for (const i of [0, 2, 4, 6]) { const p = (l, q) => { const [x, y, z] = h.hem[l][i]; return V(x * q, y, z * q) }; add('hem_a' + i, p(0, 0.3), 'hem_b' + i, p(2, 0.52), 0.11, 0.135) } else { link('thigh_', 'calf_', 0.095, 0.075); link('calf_', 'foot_', 0.066, 0.046) }
  const big = (b, p, q, r) => L.push([id(b), V(...p), id(b), V(...q), r, r]); if (thing === 'kosa') { big('prop_a', [0, 0, 0], [0, 0, 1.48], 0.017); big('prop_a', [0, 0, 1.48], [0.6, 0, 1.45], 0.026) } if (thing === 'voda') { big('prop_a', [-0.72, -0.04, 0.02], [0.72, -0.04, 0.02], 0.018); for (const b of ['prop_b', 'prop_c']) big(b, [0, -0.60, 0], [0, -0.52, 0], 0.125) } if (thing === 'fakel') big('prop_a', [0, -0.17, 0], [0, 0.55, 0], 0.024); if (thing === 'meshok') big('prop_a', [0.07, -0.08, -0.29], [0.12, -0.45, -0.37], 0.155); if (thing === 'lavka') for (const z of [-0.09, 0.09]) big('prop_a', [side - 0.71, 0.41, z], [side + 0.71, 0.41, z], 0.085)
  L.few = L.length; L.out = { kosa: 1.0, voda: 0.35, lavka: 0.3 + Math.abs(side), fakel: 0.6, meshok: 0.25 }[thing] || 0; if (!h.skirt) add('pelvis', at('pelvis'), 'pelvis', V(0, 0.80 * k, 0.01), 0.125, 0.165); add('spine_03', at('neck_01', 0, -0.08 * k), 'head', hc.clone(), 0.06, 0.07); link('foot_', 'ball_', 0.045, 0.036); link('upperarm_', 'lowerarm_', 0.068, 0.064); link('lowerarm_', 'hand_', 0.064, 0.050)
  for (const s of 'lr') { const w = at('hand_' + s); add('hand_' + s, w, 'hand_' + s, w.clone().add(w.clone().sub(at('lowerarm_' + s)).setLength(0.11 * k)), 0.040, 0.032) } if (L.length > CAPS) throw new Error('много палочек'); return L
}

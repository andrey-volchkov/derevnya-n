// Жители для сцены «Движка»: готовые тела, одежда поверх, краска в одной картинке на всех, запечённые движения. Как вставить, написано в ../README.md
import { T, U, mat, quads, still, table, tex } from '../../деревня/src/core.js'
import { ALIAS, COLORS } from './kraski.js'

const V = (...a) => new T.Vector3(...a); const LIFT = 0.045; const CAPS = 22; const SHADE = 2 + CAPS * 2      // клеток на тень одного человека
export const NEAR = { smooth: 1, beauty: 1.8 }

// Движения лежат в таблице: строка это кадр, в ней по три клетки на кость, у каждого занятия свои строки. Между кадрами переходим плавно.
// Мазки земли лежат чуть выше самой земли и чуть ближе к зрителю: человек по глубине придвинут так же, иначе лапти уходят под краску.
// Обращения выписаны по одному: цикл по костям часть видеокарт считает неверно. iAct: первая строка занятия, сколько в нём кадров, какой сейчас, во сколько раз человек выше
const MESH_V = /* glsl */`uniform highp sampler2D uWalk; uniform float uHalf; in vec4 position, aN, aB, aW, iMan, iAct, iDye; in vec2 aU; out vec3 vP, vN; out vec2 vU, vR; out float vA; flat out vec3 vDye; int f0, f1; float ft;
vec4 row(int i, int k) { return mix(texelFetch(uWalk, ivec2(i * 3 + k, f0), 0), texelFetch(uWalk, ivec2(i * 3 + k, f1), 0), ft); }
void main() { float f = mod(iAct.z, iAct.y); f0 = int(iAct.x) + int(f); f1 = int(iAct.x) + int(mod(floor(f) + 1., iAct.y)); ft = fract(f); ivec4 i = ivec4(aB + .5);
  vec4 a = row(i.x, 0) * aW.x + row(i.y, 0) * aW.y + row(i.z, 0) * aW.z + row(i.w, 0) * aW.w, b = row(i.x, 1) * aW.x + row(i.y, 1) * aW.y + row(i.z, 1) * aW.z + row(i.w, 1) * aW.w, c = row(i.x, 2) * aW.x + row(i.y, 2) * aW.y + row(i.z, 2) * aW.z + row(i.w, 2) * aW.w;
  vec4 p = vec4(position.xyz * uHalf, 1.); vec3 q = vec3(dot(a, p), dot(b, p), dot(c, p)) * iAct.w, n = vec3(dot(a.xyz, aN.xyz), dot(b.xyz, aN.xyz), dot(c.xyz, aN.xyz)); float s = sin(iMan.w), k = cos(iMan.w);
  float d = aN.w < .5 ? 16777215. : aN.w < 1.5 ? iDye.x : aN.w < 2.5 ? iDye.y : aN.w < 3.5 ? iDye.z : iDye.w; vDye = vec3(floor(d / 65536.), mod(floor(d / 256.), 256.), mod(d, 256.)) / 255.;
  vP = iMan.xyz + vec3(q.x * k + q.z * s, q.y, q.z * k - q.x * s); vN = vec3(n.x * k + n.z * s, n.y, n.z * k - n.x * s); vU = aU; vR = p.xy + p.z * .37; vA = position.w; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
  vec3 E = uEye - vP; float e = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(vP + E / e * min(.24, e * .2), 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
// Красится только серое и белёное: кожа, красная вышивка и дерево остаются как есть. С изнанки, под подолом, темно. Замятая складка изнанкой не считается: её нормаль смотрит на нас
const MESH_F = /* glsl */`uniform sampler2D uPic; in vec3 vP, vN; in vec2 vU, vR; in float vA; flat in vec3 vDye; out vec4 o;
void main() { vec3 n = normalize(vN), E = normalize(uEye - vP), k = texture(uDaub, vR / .95).rgb, c = texture(uPic, vU).rgb; float top = max(c.r, max(c.g, c.b)), ao = vA; c *= mix(vec3(1.), vDye, 1. - smoothstep(.20, .34, (top - min(c.r, min(c.g, c.b))) / max(top, .01))); if (!gl_FrontFacing && dot(n, E) < 0.) { n = -n; ao *= .4; c *= .7; }
  n = normalize(n + E * max(0., .05 - dot(n, E))); o = vec4(paint(toLin(c), n, sunSoft(vP + n * .10, .07) * cloud(vP.xz), mix(.34, 1., ao), mix(vec2(.5), k.rb, .55), vP), 1.); }`
// Рисуется после земли (62), а сами люди после неё (63, 64), поэтому на ноги тень не ложится.
// тень: прямоугольник на земле, внутри него для каждой точки ищем, заслонили ли ей солнце тело, рука или ведро. Один слой, без наложений
const SHADE_V = /* glsl */`uniform highp sampler2D uCaps; out vec3 vP; flat out int vRow; void main() { int row = gl_InstanceID, k = gl_VertexID & 3; vec2 q = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); vec4 c = texelFetch(uCaps, ivec2(0, row), 0), n = texelFetch(uCaps, ivec2(1, row), 0); vec3 L = normalize(vec3(uSun.x, 0., uSun.z)), S = vec3(-L.z, 0., L.x), P = c.xyz + L * (q.x * c.w) + S * (q.y * n.w); P.y += -(n.x * (P.x - c.x) + n.z * (P.z - c.z)) / n.y; vP = P; vRow = row; vec3 E = uEye - P; float d = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(P + E / d * min(clamp(.13 / max(E.y / d, .03), .3, 2.2), d * .3), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const SHADE_F = /* glsl */`uniform highp sampler2D uCaps; in vec3 vP; flat in int vRow; out vec4 o;
void main() { vec3 k = texture(uDaub, vP.xz / 1.1).rgb, P = vP + vec3(k.r - .5, 0., k.b - .5) * .045, X = normalize(vec3(-uSun.z, 0., uSun.x)), Y = cross(uSun, X); vec2 p = vec2(dot(P, X), dot(P, Y)); float s0 = dot(P, uSun), sh = 0., near = 0.; for (int i = 0; i < ${CAPS}; i++) { vec4 S = texelFetch(uCaps, ivec2(2 + i * 2, vRow), 0), R = texelFetch(uCaps, ivec2(3 + i * 2, vRow), 0); if (R.x <= 0.) break; vec2 ba = S.zw - S.xy; float h = sat(dot(p - S.xy, ba) / max(dot(ba, ba), 1e-6)), r = mix(R.x, R.y, h), s = mix(R.z, R.w, h) - s0; float d = length(p - S.xy - ba * h) - r, soft = .006 + .016 * max(s, 0.); sh = max(sh, (1. - smoothstep(-soft, soft, d)) * smoothstep(-.12, .0, s)); near = max(near, exp(-max(s, 0.) * 7. - max(d, 0.) * 14.)); }
  float vis = sunSoft(vP + vec3(0., .12, 0.), .1) * cloud(vP.xz); sh *= vis; vec3 c = mix(vec3(1.), vec3(.50, .56, .74), sh * (.86 + .14 * k.g)); c *= 1. - .30 * near; o = vec4(c, 1.); }`

const numbers = (w, h) => { const t = new T.DataTexture(new Float32Array(w * h * 4), w, h, T.RGBAFormat, T.FloatType); t.internalFormat = 'RGBA32F'; t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t }

// тропа: замкнутая плавная линия, по ней идут без остановок
class Way {
  constructor (points) { const curve = new T.CatmullRomCurve3(points.map(([x, y]) => V(x, 0, -y)), true, 'centripetal'); this.n = 480; this.pts = curve.getSpacedPoints(this.n); this.long = curve.getLength() }
  at (d, out) { const k = ((d / this.long) % 1 + 1) % 1 * this.n; const i = Math.floor(k); return out.lerpVectors(this.pts[i], this.pts[(i + 1) % (this.n + 1)], k - i) }
  yaw (d) { this.at(d - 0.3, a1); this.at(d + 0.3, a2); return Math.atan2(a2.x - a1.x, a2.z - a1.z) }
}

const pack = h => parseInt(h.slice(1), 16)
export class Folk {
  /**
   * pk: разобранный lyudi.bin; picture: lyudi.jpg; land: земля «Движка» (высота в точке); list: кто где и что делает, метры карты:
   *   { who, act, way: [[x, y], ...], late }  идёт, несёт воду, бежит или косит по замкнутому кругу
   *   { who, act, at: [x, y], az, late }      сидит на месте, az куда смотрит, градусы от севера по часовой; косарь по at ходит кругом радиусом 3 м
   * late: на сколько секунд впереди (сдвигает и место, и само движение), start: с какого метра тропы начать. Не обязательно: tall во сколько раз выше обычного, dye { top, low, hat, hair } краски, look номер набора красок, bench на сколько метров середина лавки левее сидящего, false если он сел на чужую лавку
   */
  constructor (pk, picture, land, list) {
    this.pk = pk; this.land = land; this.near = 1; this.on = true; this.meshes = []; this.caps = numbers(SHADE, list.length); const X = V(); const Y = V(); this.axes = [X, Y]; this.pic = tex(picture, { wrap: T.ClampToEdgeWrapping, aniso: 4 }); this.picture = picture
    const info = this.info = pk.head.lyudi; if (!info.move) { const a = pk.arr('dvizh'); const k = info.reach / 32767; info.move = Float32Array.from(a, v => v * k) }
    this.table = table(info.move, info.bones.length * 3); const mesh = mat(MESH_V, MESH_F, { uniforms: { uWalk: { value: this.table }, uPic: { value: this.pic }, uHalf: { value: info.half } } }); this.mesh = mesh
    this.men = list.map((o, row) => this.man(o, row)); const need = {}; for (const m of this.men) for (const k of m.parts) need[k] = (need[k] || 0) + 1
    this.kinds = new Map(Object.entries(need).map(([name, count]) => { let from = 0; const lods = info.who[name].n.map(n => {
      const g = new T.InstancedBufferGeometry(); for (const [a, k] of [['position', 'p'], ['aN', 'n'], ['aU', 'u'], ['aB', 'B'], ['aW', 'w']]) g.setAttribute(a, pk.at(`${name}.${k}`)); g.setIndex(pk.at(name + '.i')); g.setDrawRange(from * 3, n * 3); from += n
      for (const k of ['iMan', 'iAct', 'iDye']) { const a = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a) } g.instanceCount = 0; const q = still(g, mesh, 63); q.visible = false; return q }); this.meshes.push(...lods); return [name, { lods, n: [0, 0, 0] }] }))
    const s = mat(SHADE_V, SHADE_F, { uniforms: { uCaps: { value: this.caps } }, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); this.shade = still(quads(1, 0, list.length), s, 62); this.meshes.push(this.shade)
  }
  man (o, row) {
    const kin = ALIAS[o.who] || { who: o.who }; const head = this.info.who[kin.who]; const act = head && head.acts[o.act || 'idti']; if (!act) throw new Error(`нет такого жителя или занятия: ${o.who}, ${o.act}`); if (!o.way && !o.at) throw new Error(`не сказано, где ${o.who}`)
    const sits = act.speed === 0; const tall = sits ? 1 : o.tall || 1; const thing = act.with === 'lavka' && o.bench === false ? null : act.with; const [x, y] = o.at || []; const ring = () => Array.from({ length: 12 }, (_, i) => { const a = Math.PI * 2 * i / 12 + (o.az || 0) * Math.PI / 180; return [x + 3 * Math.sin(a), y + 3 * Math.cos(a)] })
    const c = COLORS[kin.who]; const look = o.look ?? row; const dye = {}; Object.keys(c).forEach((k, i) => { dye[k] = c[k][(look * (i + 1) + (i * look >> 2)) % c[k].length] }); Object.assign(dye, kin.dye, o.dye)
    const caps = solids(head, this.info, thing, o.bench || 0); return { ...o, row, head, act, sits, tall, parts: thing ? [kin.who, thing] : [kin.who], way: sits ? null : new Way(o.way || ring()), late: o.late || 0, dye: ['top', 'low', 'hat', 'hair'].map(k => pack(dye[k] || '#ffffff')), caps, at: V(), yaw: 0, ph: 0, ball: new T.Sphere(V(), head.H * tall * 0.75 + (thing && !sits ? 0.7 : 0.2)), d: 1, seen: true, home: o.at }
  }
  /** где человек в секунду t и в какой точке движения: одно вытекает из другого, поэтому ступни не скользят */
  where (m, t) {
    const time = t + m.late; const a = m.act; m.ph = ((time / a.time) % 1 + 1) % 1 * a.frames
    if (m.sits) { m.at.set(m.home[0], 0, -m.home[1]); m.yaw = Math.PI - (m.az || 0) * Math.PI / 180 } else { const d = time * a.speed * m.tall + (m.start || 0); m.way.at(d, m.at); m.yaw = m.way.yaw(d) }
    m.at.y = this.land.height(m.at.x, m.at.z) + LIFT; return m
  }
  update (t, eye, frustum) {
    const S = U.uSun.value; const [X, Y] = this.axes; X.set(-S.z, 0, S.x).normalize(); Y.crossVectors(S, X); const L = Math.hypot(S.x, S.z); const c = this.caps.image.data; const flat = S.y / L
    for (const m of this.men) {
      this.where(m, t); const H = m.head.H * m.tall; const G = m.at; m.ball.center.copy(G); m.ball.center.y += H * 0.5; m.d = eye ? m.ball.center.distanceTo(eye) : 1; m.seen = !frustum || frustum.intersectsSphere(wider.set(m.ball.center, H * 0.5 / flat + 0.6)); if (!m.seen) continue
      // тень: каждая часть тела это палочка с толщиной, видимая со стороны солнца. Вдали хватает туловища, ног, головы и предмета
      let o = m.row * SHADE * 4; const n = this.slope(G.x, G.z); const long = H * 1.15 / flat; const x = -S.x / L * long * 0.44; const z = -S.z / L * long * 0.44; const out = m.caps.out; c.set([G.x + x, G.y + 0.01 - (n.x * x + n.z * z) / n.y, G.z + z, long * 0.56 + 0.35 + out, n.x, n.y, n.z, H * 0.62 + out], o); o += 8; const count = m.d < 48 * this.near ? m.caps.length : m.caps.few
      for (let i = 0; i < count; i++) { const [b0, p0, b1, p1, r0, r1] = m.caps[i]; this.point(m, b0, p0, a1); this.point(m, b1, p1, a2); c[o++] = a1.dot(X); c[o++] = a1.dot(Y); c[o++] = a2.dot(X); c[o++] = a2.dot(Y); c[o++] = r0; c[o++] = r1; c[o++] = a1.dot(S); c[o++] = a2.dot(S) } if (count < CAPS) c[o + 4] = 0
    }
    this.caps.needsUpdate = true
  }
  /** точка p покоя, привязанная к кости b, в мире */
  point (m, b, p, out) {
    const M = this.info.move; const bones = this.info.bones.length; const { row, frames } = m.act; const i = Math.floor(m.ph); const f = m.ph - i; const A = ((row + i % frames) * bones + b) * 12; const B = ((row + (i + 1) % frames) * bones + b) * 12; const q = k => { const g = j => M[A + k * 4 + j] * (1 - f) + M[B + k * 4 + j] * f; return (g(0) * p.x + g(1) * p.y + g(2) * p.z + g(3)) * m.tall }
    const x = q(0); const y = q(1); const z = q(2); const s = Math.sin(m.yaw); const c = Math.cos(m.yaw); return out.set(m.at.x + x * c + z * s, m.at.y + y, m.at.z + z * c - x * s)
  }
  slope (x, z) { const f = (a, b) => this.land.height(a, b); const e = 0.6; return norm.set(f(x - e, z) - f(x + e, z), 2 * e, f(x, z - e) - f(x, z + e)).normalize() }
  /** кого какой сеткой рисовать: чем дальше, тем легче */
  pick (near = this.near) {
    let any = 0; for (const k of this.kinds.values()) k.n.fill(0)
    for (const m of this.men) { if (!m.seen || !this.on) continue; any++; const l = m.d < 16 * near ? 0 : m.d < 48 * near ? 1 : 2; for (const name of m.parts) { const k = this.kinds.get(name); const side = name === 'lavka' && m.bench || 0; const { iMan, iAct, iDye } = k.lods[l].geometry.attributes; const i = k.n[l]++; iMan.setXYZW(i, m.at.x + side * Math.cos(m.yaw), m.at.y, m.at.z - side * Math.sin(m.yaw), m.yaw); iAct.setXYZW(i, m.act.row, m.act.frames, m.ph, m.tall); iDye.setXYZW(i, ...m.dye) } }
    for (const { lods, n } of this.kinds.values()) lods.forEach((q, i) => { const g = q.geometry; g.instanceCount = n[i]; q.visible = n[i] > 0; if (q.visible) for (const k of ['iMan', 'iAct', 'iDye']) g.attributes[k].needsUpdate = true })
    this.shade.visible = any > 0; return any
  }
  get triangles () { let n = 0; for (const m of this.meshes) if (m.visible) n += m.geometry.drawRange.count / 3 * m.geometry.instanceCount; return n }
  dispose () { for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose() } this.mesh.dispose(); this.shade.material.dispose(); this.table.dispose(); this.caps.dispose(); this.pic.dispose() }
}

const a1 = V(); const a2 = V(); const norm = V(); const wider = new T.Sphere()
// палочки с толщиной для тени. Первыми идут те, без которых тень не узнать издали
function solids (h, info, thing, side) {
  const id = n => info.bones.indexOf(n); const at = (n, x = 0, y = 0, z = 0) => V(...h.joints[id(n)]).add(V(x, y, z)); const k = h.H / 1.72; const hc = V(...h.hc); const L = []; const add = (b0, p0, b1, p1, r0, r1) => L.push([id(b0), p0, id(b1), p1, r0 * k, r1 * k]); const link = (a, b, r0, r1) => { for (const s of 'lr') add(a + s, at(a + s), b + s, at(b + s), r0, r1) }
  add('pelvis', at('pelvis', 0, -0.02), 'spine_03', at('neck_01', 0, -0.10 * k, 0.01), 0.135, 0.130); add('head', hc.clone().add(V(0, -0.05 * k, 0.01)), 'head', hc.clone().add(V(0, 0.12 * k, -0.02)), 0.085, 0.085)
  if (h.skirt) for (const i of [0, 2, 4, 6]) { const p = (l, q) => { const [x, y, z] = h.hem[l][i]; return V(x * q, y, z * q) }; add('hem_a' + i, p(0, 0.3), 'hem_b' + i, p(2, 0.52), 0.11, 0.135) } else { link('thigh_', 'calf_', 0.095, 0.075); link('calf_', 'foot_', 0.066, 0.046) }
  const big = (b, p, q, r) => L.push([id(b), V(...p), id(b), V(...q), r, r]); if (thing === 'kosa') { big('prop_a', [0, 0, 0], [0, 0, 1.48], 0.017); big('prop_a', [0, 0, 1.48], [0.6, 0, 1.45], 0.026) } if (thing === 'voda') { big('prop_a', [-0.72, -0.04, 0.02], [0.72, -0.04, 0.02], 0.018); for (const b of ['prop_b', 'prop_c']) big(b, [0, -0.60, 0], [0, -0.52, 0], 0.125) } if (thing === 'lavka') for (const z of [-0.09, 0.09]) big('prop_a', [side - 0.71, 0.41, z], [side + 0.71, 0.41, z], 0.085)
  L.few = L.length; L.out = { kosa: 1.0, voda: 0.35, lavka: 0.3 + Math.abs(side) }[thing] || 0; if (!h.skirt) add('pelvis', at('pelvis'), 'pelvis', V(0, 0.80 * k, 0.01), 0.125, 0.165); add('spine_03', at('neck_01', 0, -0.08 * k), 'head', hc.clone(), 0.06, 0.07); link('foot_', 'ball_', 0.045, 0.036); link('upperarm_', 'lowerarm_', 0.068, 0.064); link('lowerarm_', 'hand_', 0.064, 0.050)
  for (const s of 'lr') { const w = at('hand_' + s); add('hand_' + s, w, 'hand_' + s, w.clone().add(w.clone().sub(at('lowerarm_' + s)).setLength(0.11 * k)), 0.040, 0.032) } if (L.length > CAPS) throw new Error('много палочек'); return L
}

// Люди для сцены «Движка»: готовое тело, одежда поверх него, краска в картинке, запечённая ходьба. Как вставить, написано в ../README.md
import { T, U, mat, quads, still, table, tex } from '../../деревня/src/core.js'

const V = (...a) => new T.Vector3(...a); const LIFT = 0.045; const CAPS = 18; const SHADE = 2 + CAPS * 2      // клеток на тень одного человека
export const NEAR = { smooth: 1, beauty: 1.8 }

// Ходьба лежит в таблице: строка это кадр шага, в ней по три клетки на кость. Между кадрами переходим плавно.
// Мазки земли лежат чуть выше самой земли и чуть ближе к зрителю: человек по глубине придвинут так же, иначе лапти уходят под краску.
// Обращения выписаны по одному: цикл по костям часть видеокарт считает неверно.
const MESH_V = /* glsl */`uniform highp sampler2D uWalk; uniform float uHalf, uFrames; in vec4 position, aN, aB, aW, iMan; in vec2 aU; in float iPh; out vec3 vP, vN; out vec2 vU, vR; out float vA; int f0, f1; float ft;
vec4 row(int i, int k) { return mix(texelFetch(uWalk, ivec2(i * 3 + k, f0), 0), texelFetch(uWalk, ivec2(i * 3 + k, f1), 0), ft); }
void main() { float f = mod(iPh, uFrames); f0 = int(f); f1 = int(mod(float(f0) + 1., uFrames)); ft = f - float(f0); ivec4 i = ivec4(aB + .5);
  vec4 a = row(i.x, 0) * aW.x + row(i.y, 0) * aW.y + row(i.z, 0) * aW.z + row(i.w, 0) * aW.w, b = row(i.x, 1) * aW.x + row(i.y, 1) * aW.y + row(i.z, 1) * aW.z + row(i.w, 1) * aW.w, c = row(i.x, 2) * aW.x + row(i.y, 2) * aW.y + row(i.z, 2) * aW.z + row(i.w, 2) * aW.w;
  vec4 p = vec4(position.xyz * uHalf, 1.); vec3 q = vec3(dot(a, p), dot(b, p), dot(c, p)), n = vec3(dot(a.xyz, aN.xyz), dot(b.xyz, aN.xyz), dot(c.xyz, aN.xyz)); float s = sin(iMan.w), k = cos(iMan.w);
  vP = iMan.xyz + vec3(q.x * k + q.z * s, q.y, q.z * k - q.x * s); vN = vec3(n.x * k + n.z * s, n.y, n.z * k - n.x * s); vU = aU; vR = p.xy + p.z * .37; vA = position.w; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
  vec3 E = uEye - vP; float d = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(vP + E / d * min(.24, d * .2), 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const MESH_F = /* glsl */`uniform sampler2D uPic; in vec3 vP, vN; in vec2 vU, vR; in float vA; out vec4 o;
void main() { vec3 n = normalize(vN), E = normalize(uEye - vP), k = texture(uDaub, vR / .95).rgb; n = normalize(n + E * max(0., .05 - dot(n, E))); o = vec4(paint(toLin(texture(uPic, vU).rgb), n, sunSoft(vP + n * .10, .07) * cloud(vP.xz), mix(.34, 1., vA), mix(vec2(.5), k.rb, .55), vP), 1.); }`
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

export class Folk {
  /** pk: разобранный lyudi.bin; picture: lyudi.jpg; land: земля «Движка» (высота в точке); list: кто где идёт, [{ who: 'grisha', way: [[x, y], ...], late }] в метрах карты, late: на сколько секунд впереди */
  constructor (pk, picture, land, list) {
    this.pk = pk; this.picture = picture; this.land = land; this.near = 1; this.on = true; this.kinds = new Map(); this.meshes = []; this.caps = numbers(SHADE, list.length); const X = V(); const Y = V(); this.axes = [X, Y]; this.pic = tex(picture, { wrap: T.ClampToEdgeWrapping, aniso: 4 })
    this.men = list.map((o, row) => { const head = pk.head[o.who]; return { ...o, row, head, way: new Way(o.way), at: V(), yaw: 0, ph: 0, ball: new T.Sphere(V(), head.H * 0.75), d: 1, seen: true } })
    for (const who of new Set(list.map(o => o.who))) {
      const men = this.men.filter(m => m.who === who); const h = pk.head[who]; h.move ||= pk.arr(who + '.walk'); h.solids ||= solids(h); const m = mat(MESH_V, MESH_F, { side: T.FrontSide, uniforms: { uWalk: { value: table(h.move, h.bones * 3) }, uPic: { value: this.pic }, uHalf: { value: h.half }, uFrames: { value: h.frames } } }); let from = 0
      const lods = h.n.map(n => { const g = new T.InstancedBufferGeometry(); for (const [a, k] of [['position', 'p'], ['aN', 'n'], ['aU', 'u'], ['aB', 'B'], ['aW', 'w']]) g.setAttribute(a, pk.at(`${who}.${k}`)); g.setIndex(pk.at(who + '.i')); g.setDrawRange(from * 3, n * 3); from += n; for (const [k, c] of [['iMan', 4], ['iPh', 1]]) { const a = new T.InstancedBufferAttribute(new Float32Array(men.length * c), c); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a) } g.instanceCount = 0; const q = still(g, m, 63); q.visible = false; return q }); this.kinds.set(who, { men, lods }); this.meshes.push(...lods)
    }
    const s = mat(SHADE_V, SHADE_F, { uniforms: { uCaps: { value: this.caps } }, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); this.shade = still(quads(1, 0, list.length), s, 62); this.meshes.push(this.shade)
  }
  /** где человек в секунду t и в какой точке шага: одно вытекает из другого, поэтому ступни не скользят */
  where (m, t) { const h = m.head; const d = (t + (m.late || 0)) * h.speed; m.way.at(d, m.at); m.at.y = this.land.height(m.at.x, m.at.z) + LIFT; m.yaw = m.way.yaw(d); m.ph = d / (h.speed * h.time) % 1 * h.frames; return m }
  update (t, eye, frustum) {
    const S = U.uSun.value; const [X, Y] = this.axes; X.set(-S.z, 0, S.x).normalize(); Y.crossVectors(S, X); const L = Math.hypot(S.x, S.z); const c = this.caps.image.data; const flat = S.y / L
    for (const m of this.men) {
      this.where(m, t); const H = m.head.H; const G = m.at; m.ball.center.copy(G); m.ball.center.y += H * 0.5; m.d = eye ? m.ball.center.distanceTo(eye) : 1; m.seen = !frustum || frustum.intersectsSphere(wider.set(m.ball.center, H * 0.5 / flat)); if (!m.seen) continue
      // тень: каждая часть тела это палочка с толщиной, видимая со стороны солнца
      let o = m.row * SHADE * 4; const n = this.slope(G.x, G.z); const long = H * 1.15 / flat; const x = -S.x / L * long * 0.44; const z = -S.z / L * long * 0.44; c.set([G.x + x, G.y + 0.01 - (n.x * x + n.z * z) / n.y, G.z + z, long * 0.56 + 0.35, n.x, n.y, n.z, H * 0.62], o); o += 8
      for (const [b0, p0, b1, p1, r0, r1] of m.head.solids) { this.point(m, b0, p0, a1); this.point(m, b1, p1, a2); c[o++] = a1.dot(X); c[o++] = a1.dot(Y); c[o++] = a2.dot(X); c[o++] = a2.dot(Y); c[o++] = r0; c[o++] = r1; c[o++] = a1.dot(S); c[o++] = a2.dot(S) } if (m.head.solids.length < CAPS) c[o + 4] = 0
    }
    this.caps.needsUpdate = true
  }
  /** точка p покоя, привязанная к кости b, в мире */
  point (m, b, p, out) {
    const { move: M, bones, frames } = m.head; const i = Math.floor(m.ph); const f = m.ph - i; const A = (i % frames * bones + b) * 12; const B = ((i + 1) % frames * bones + b) * 12; const q = k => { const g = j => M[A + k * 4 + j] * (1 - f) + M[B + k * 4 + j] * f; return g(0) * p.x + g(1) * p.y + g(2) * p.z + g(3) }
    const x = q(0); const y = q(1); const z = q(2); const s = Math.sin(m.yaw); const c = Math.cos(m.yaw); return out.set(m.at.x + x * c + z * s, m.at.y + y, m.at.z + z * c - x * s)
  }
  slope (x, z) { const f = (a, b) => this.land.height(a, b); const e = 0.6; return norm.set(f(x - e, z) - f(x + e, z), 2 * e, f(x, z - e) - f(x, z + e)).normalize() }
  /** кого какой сеткой рисовать: чем дальше, тем легче */
  pick (near = this.near) {
    let any = 0; for (const { men, lods } of this.kinds.values()) { const n = [0, 0, 0]; for (const m of men) { if (!m.seen || !this.on) continue; any++; const l = m.d < 16 * near ? 0 : m.d < 48 * near ? 1 : 2; const { iMan, iPh } = lods[l].geometry.attributes; iMan.setXYZW(n[l], m.at.x, m.at.y, m.at.z, m.yaw); iPh.setX(n[l]++, m.ph) } lods.forEach((q, i) => { const g = q.geometry; g.instanceCount = n[i]; q.visible = n[i] > 0; g.attributes.iMan.needsUpdate = g.attributes.iPh.needsUpdate = q.visible }) }
    this.shade.visible = any > 0; return any
  }
  get triangles () { let n = 0; for (const m of this.meshes) if (m.visible) n += m.geometry.drawRange.count / 3 * m.geometry.instanceCount; return n }
  dispose () { for (const m of this.meshes) { m.removeFromParent(); m.material.dispose() } this.caps.dispose(); this.pic.dispose() }
}

const a1 = V(); const a2 = V(); const norm = V(); const wider = new T.Sphere()
// палочки с толщиной для тени
function solids (h) {
  const id = n => h.names.indexOf(n); const at = (n, x = 0, y = 0, z = 0) => V(...h.joints[id(n)]).add(V(x, y, z)); const hc = V(...h.hc); const L = [[id('pelvis'), at('pelvis', 0, -0.02), id('spine_03'), at('neck_01', 0, -0.10, 0.01), 0.135, 0.130], [id('pelvis'), at('pelvis'), id('pelvis'), V(0, 0.80, 0.01), 0.125, 0.165], [id('spine_03'), at('neck_01', 0, -0.08), id('head'), hc.clone(), 0.06, 0.07], [id('head'), hc.clone().add(V(0, -0.05, 0.01)), id('head'), hc.clone().add(V(0, 0.13, -0.02)), 0.085, 0.085]]
  for (const s of 'lr') { const link = (a, b, r0, r1) => L.push([id(a + s), at(a + s), id(b + s), at(b + s), r0, r1]); link('upperarm_', 'lowerarm_', 0.068, 0.064); link('lowerarm_', 'hand_', 0.064, 0.050); link('thigh_', 'calf_', 0.095, 0.075); link('calf_', 'foot_', 0.066, 0.046); link('foot_', 'ball_', 0.045, 0.036); const w = at('hand_' + s); L.push([id('hand_' + s), w, id('hand_' + s), w.clone().add(w.clone().sub(at('lowerarm_' + s)).setLength(0.11)), 0.040, 0.032]) }
  return L.slice(0, CAPS)
}

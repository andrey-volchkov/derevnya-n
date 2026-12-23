// Люди для сцены «Движка»: фигуры с мазками, позы, тень на земле. Как вставить, написано в ../README.md
import { T, U, LAY, DAB_F, DAB_V, clamp, mat, quads, span, still, table } from '../../деревня/src/core.js'
import { Body, V } from './telo.js'
import { ACTS } from './dela.js'

const WIDE = 80; const CAPS = 18; const SHADE = 2 + CAPS * 2      // чисел (четвёрок) на человека: кости и взгляд, тень
export const NEAR = { smooth: 1, beauty: 1.8 }

const BONE = /* glsl */`uniform highp sampler2D uBones; vec4 bone(int i, int k, int row) { return texelFetch(uBones, ivec2(i * 3 + k, row), 0); }`
const MESH_V = BONE + /* glsl */`in vec4 position, aN, aC, aB, aW; in float iRow; uniform float uHalf; out vec3 vP, vN, vC, vR, vE; out vec2 vG; out float vA, vM;
void main() { int row = int(iRow + .5); ivec4 i = ivec4(aB + .5); vec4 a = bone(i.x, 0, row) * aW.x + bone(i.y, 0, row) * aW.y + bone(i.z, 0, row) * aW.z + bone(i.w, 0, row) * aW.w, b = bone(i.x, 1, row) * aW.x + bone(i.y, 1, row) * aW.y + bone(i.z, 1, row) * aW.z + bone(i.w, 1, row) * aW.w, c = bone(i.x, 2, row) * aW.x + bone(i.y, 2, row) * aW.y + bone(i.z, 2, row) * aW.z + bone(i.w, 2, row) * aW.w;
  vR = position.xyz * uHalf; vec4 p = vec4(vR, 1.); vP = vec3(dot(a, p), dot(b, p), dot(c, p)); vE = aN.xyz; vN = vec3(dot(a.xyz, vE), dot(b.xyz, vE), dot(c.xyz, vE)); vC = toLin(aC.rgb); vA = position.w; vM = aN.w * 12.7; vG = texelFetch(uBones, ivec2(72, row), 0).xy; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`
// кожа: свет мягко заходит за край, на границе тени она краснее, как в портрете
const FLESH = /* glsl */`vec3 flesh(vec3 alb, vec3 n, float vis, float ao, vec2 j, vec3 P) { float l = dot(n, uSun), d = sat((l + .22) / 1.22); vec3 E = uSunC * d * mix(vec3(1., .50, .38), vec3(1.), smoothstep(.0, .42, d)) * vis * .94 + mix(uLowC * vec3(1.25, 1.02, .95), uSkyC * vec3(1.04, .98, .84), n.y * .5 + .5) * ao; vec3 c = alb * E * (.88 + .24 * j.x); c *= mix(vec3(1.09, .98, .88), vec3(.92, .99, 1.12), j.y); return toS(curve(haze(c, P))); }`
const MESH_F = FLESH + /* glsl */`in vec3 vP, vN, vC, vR, vE; in vec2 vG; in float vA, vM; out vec4 o;
void main() { vec3 n = normalize(vN), E = normalize(uEye - vP); if (dot(n, E) < 0. && vM > .5 && vM < 1.5) n = -n; int m = int(vM + .5); vec3 r = abs(vE); vec2 q = r.x > max(r.y, r.z) ? vR.zy : r.y > r.z ? vR.xz : vR.xy; vec3 k = texture(uDaub, q / (m == 1 ? .42 : .95)).rgb; float vis = sunSoft(vP + n * .10, .07) * cloud(vP.xz), ao = vA; vec3 c;
  if (m == 2) { vec2 g = normalize(vE).xy - vG; float d = length(g * vec2(1., .96)); vec3 a = mix(vC * (.75 + .9 * smoothstep(.18, .40, d)) * (.8 + .5 * sat(-g.y * 2. + .3)), vec3(.012, .009, .010), smoothstep(.235, .195, d)); a = mix(a, vec3(.02, .015, .014), smoothstep(.40, .47, d)); a = mix(a, vec3(.66, .58, .52), smoothstep(.49, .54, d)); float lid = mix(.42, 1., smoothstep(.62, .05, vE.y)); c = paint(a * lid, normalize(n + vec3(0., .4, 0.)), vis * lid, .9, vec2(.5), vP); float s = smoothstep(.115, .07, length(g - vec2(.13, .19))) * lid; c = mix(c, vec3(.98, .95, .88), s * .95); }
  else if (m == 1) c = flesh(vC, n, vis, mix(.40, 1., ao), mix(vec2(.5), k.rb, .7), vP);
  else { vec3 a = vC; if (m == 3) a *= .72 + .6 * k.g; c = paint(a, n, vis, mix(.36, 1., ao), mix(vec2(.5), k.rb, .7), vP); if (m >= 4) { vec3 R = reflect(-E, n); R.y = abs(R.y); float f = m == 5 ? .75 : .30; c = mix(c, dome(R) * (m == 5 ? 1. : .9), f); c += vec3(1., .86, .62) * pow(sat(dot(R, uSun)), 60.) * vis * .8; } }
  o = vec4(c, 1.); }`
// мазок на человеке едет вместе с костью. flag 1 веко, 2 кожа, 3 волосы. Дальние мазки тают по важности, лица последними
const DABS_V = BONE + FLESH + DAB_V + /* glsl */`in float iRow; uniform highp sampler2D uDabs; uniform float uAll, uNear; uniform vec3 uHc;
void main() { int row = int(iRow + .5), i = dabId(); ivec2 t = ivec2((i & 255) * 4, i >> 8); vec4 A4 = texelFetch(uDabs, t, 0), D = texelFetch(uDabs, t + ivec2(1, 0), 0), N4 = texelFetch(uDabs, t + ivec2(2, 0), 0), C4 = texelFetch(uDabs, t + ivec2(3, 0), 0); int code = int(C4.w + .5), b0 = code & 31, b1 = (code >> 5) & 31, flag = (code >> 10) & 3; float w = float(code >> 12) / 255., w0 = 1. - w; vec4 a = bone(b0, 0, row) * w0 + bone(b1, 0, row) * w, b = bone(b0, 1, row) * w0 + bone(b1, 1, row) * w, c = bone(b0, 2, row) * w0 + bone(b1, 2, row) * w; vec4 p = vec4(A4.xyz, 1.); vec3 A = vec3(dot(a, p), dot(b, p), dot(c, p)), X = normalize(vec3(dot(a.xyz, D.xyz), dot(b.xyz, D.xyz), dot(c.xyz, D.xyz))), N = normalize(vec3(dot(a.xyz, N4.xyz), dot(b.xyz, N4.xyz), dot(c.xyz, N4.xyz)));
  vec3 E = uEye - A; float d = length(E); E /= d; float len = D.w, wid = N4.w, px = uPx * d; float g = sat((1. - smoothstep(uNear * .30, uNear, d) - float(i) / uAll) * 9. + step(d, uNear * .30)); if (flag == 1) { float s = texelFetch(uBones, ivec2(72, row), 0).z; g *= step(.04, s); wid *= .3 + .7 * s; } g *= smoothstep(.22, .5, wid / px); if (g < .03 || dot(N, E) < -.12) { none(); return; }
  float r = A4.w; vec3 z = h13(r * 917.); vec2 q = dabCorner(); float face = flag == 3 ? .45 : 0., lift = (flag == 0 ? .004 : flag == 3 ? .004 : .0015) + px * .4; wid = max(wid, px * .8) * g; len *= mix(.5, 1., g) * (flag == 0 ? mix(.42, 1., smoothstep(.05, .60, dot(N, E))) : 1.); vec3 Y = normalize(cross(N, X)), Yv = normalize(cross(E, X)); Y = normalize(mix(Y, Yv * (dot(Y, Yv) < 0. ? -1. : 1.), face)); vec3 P = A + X * (q.x * len) + Y * (q.y * wid) + E * lift; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); vec2 uv = q * .5 + .5; if (fract(r * 37.3) > .5) uv.y = 1. - uv.y; vUv = cell(floor(fract(r * 91.7) * 16.), uv); vS = 0.; vT = uv.x;
  float vis = sunAt(A + N * .12) * cloud(A.xz); vec2 j = mix(vec2(.5), z.xy, flag == 2 || flag == 1 ? .42 : .75); vC = vec4(flag == 1 || flag == 2 ? flesh(C4.rgb, N, vis, .95, j, A) : paint(C4.rgb * 1.04, N, vis, .95, j, A), 0.); }`
// Рисуется после земли (62), а сами люди после неё (63, 64), поэтому на ноги тень не ложится.
// тень: прямоугольник на земле, внутри него для каждой точки ищем, заслонили ли ей солнце тело, рука или ведро. Один слой, без наложений
const SHADE_V = /* glsl */`uniform highp sampler2D uCaps; out vec3 vP; flat out int vRow; void main() { int row = gl_InstanceID, k = gl_VertexID & 3; vec2 q = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); vec4 c = texelFetch(uCaps, ivec2(0, row), 0), n = texelFetch(uCaps, ivec2(1, row), 0); vec3 L = normalize(vec3(uSun.x, 0., uSun.z)), S = vec3(-L.z, 0., L.x), P = c.xyz + L * (q.x * c.w) + S * (q.y * n.w); P.y += -(n.x * (P.x - c.x) + n.z * (P.z - c.z)) / n.y; vP = P; vRow = row; vec3 E = uEye - P; float d = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(P + E / d * min(clamp(.13 / max(E.y / d, .03), .3, 2.2), d * .3), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const SHADE_F = /* glsl */`uniform highp sampler2D uCaps; in vec3 vP; flat in int vRow; out vec4 o;
void main() { vec3 k = texture(uDaub, vP.xz / 1.1).rgb, P = vP + vec3(k.r - .5, 0., k.b - .5) * .045, X = normalize(vec3(-uSun.z, 0., uSun.x)), Y = cross(uSun, X); vec2 p = vec2(dot(P, X), dot(P, Y)); float s0 = dot(P, uSun), sh = 0., near = 0.; for (int i = 0; i < ${CAPS}; i++) { vec4 S = texelFetch(uCaps, ivec2(2 + i * 2, vRow), 0), R = texelFetch(uCaps, ivec2(3 + i * 2, vRow), 0); if (R.x <= 0.) break; vec2 ba = S.zw - S.xy; float h = sat(dot(p - S.xy, ba) / max(dot(ba, ba), 1e-6)), r = mix(R.x, R.y, h), s = mix(R.z, R.w, h) - s0; float d = length(p - S.xy - ba * h) - r, soft = .006 + .016 * max(s, 0.); sh = max(sh, (1. - smoothstep(-soft, soft, d)) * smoothstep(-.12, .0, s)); near = max(near, exp(-max(s, 0.) * 7. - max(d, 0.) * 14.)); }
  float vis = sunSoft(vP + vec3(0., .12, 0.), .1) * cloud(vP.xz); sh *= vis; vec3 c = mix(vec3(1.), vec3(.50, .56, .74), sh * (.86 + .14 * k.g)); c *= 1. - .30 * near; o = vec4(c, 1.); }`

const numbers = (w, h) => { const t = new T.DataTexture(new Float32Array(w * h * 4), w, h, T.RGBAFormat, T.FloatType); t.internalFormat = 'RGBA32F'; t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t }

export class Folk {
  /** pk: разобранный lyudi.bin; land: земля «Движка» (высота в точке); list: кто и чем занят, [{ who: 'grisha', act: 'kosa', at: [x, y], turn, ... }] в метрах карты */
  constructor (pk, land, list) {
    this.pk = pk; this.land = land; this.all = list.length; this.bones = numbers(WIDE, this.all); this.caps = numbers(SHADE, this.all); this.kinds = new Map(); this.meshes = []; const X = V(); const Y = V(); this.axes = [X, Y]; this.near = 1; this.on = true
    this.men = list.map((o, row) => { const head = pk.head[o.who]; const body = new Body(head, pk.head.bones); const act = new ACTS[o.act](body, o, land); return { ...o, row, head, body, act, caps: solids(head, body.id, o.who), ball: new T.Sphere(V(), head.H * 0.75), t: -1 } })
    for (const who of pk.head.who) {
      const men = this.men.filter(m => m.who === who); if (!men.length) continue; const h = pk.head[who]; const u = { uBones: { value: this.bones }, uHalf: { value: h.half } }; const all = pk.at(who + '.i'); const make = (from, count, order) => { const g = new T.InstancedBufferGeometry(); for (const [a, k] of [['position', 'p'], ['aN', 'n'], ['aC', 'c'], ['aB', 'b'], ['aW', 'w']]) g.setAttribute(a, pk.at(`${who}.${k}`)); g.setIndex(all); g.setDrawRange(from * 3, count * 3); return rows(g, men.length, this.skin(u), order) }
      const lods = [make(0, h.n[0], 63), make(h.n[0], h.n[1], 63), make(h.n[0] + h.n[1], h.n[2], 63)]; const dabs = rows(quads(h.dabs), men.length, mat(DABS_V, DAB_F, { ...LAY, uniforms: { ...u, uDabs: { value: table(pk.arr(who + '.d'), 1024) }, uAll: { value: h.dabs }, uNear: { value: 14 }, uHc: { value: V(...h.hc) } } }), 64); this.kinds.set(who, { men, lods, dabs }); this.meshes.push(...lods, dabs)
    }
    const sg = quads(1, 0, this.all); this.shade = still(sg, new T.RawShaderMaterial({ ...pick(mat(SHADE_V, SHADE_F, { uniforms: { uCaps: { value: this.caps } } })), depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }), 62); this.meshes.push(this.shade)
  }
  skin (u) { return this.skin_ ||= {}, this.skin_[u.uHalf.value] ||= mat(MESH_V, MESH_F, { uniforms: u }) }
  // позы на секунду t: считаем тех, кто виден. Чем дальше, тем реже
  update (t, eye, frustum) {
    const S = U.uSun.value; const [X, Y] = this.axes; X.set(-S.z, 0, S.x).normalize(); Y.crossVectors(S, X); const L = Math.hypot(S.x, S.z); const c = this.caps.image.data; const flat = S.y / L
    for (const m of this.men) {
      m.act.where(t, m.body); m.ball.center.copy(m.body.at); m.ball.center.y += m.head.H * 0.5; const seen = !frustum || frustum.intersectsSphere(wider.set(m.ball.center, m.head.H * 0.5 / flat)); m.d = eye ? m.ball.center.distanceTo(eye) : 1; m.seen = seen; if (!seen) continue; const every = m.d < 25 ? 0 : m.d < 60 ? 1 / 30 : 1 / 12; if (m.t >= 0 && every && Math.abs(t - m.t) < every) continue; m.t = t
      m.body.gaze[0] = m.body.gaze[1] = 0; m.act.pose(t, m.body, eye); m.body.blink = blink(t, m.row); m.body.write(this.bones.image.data, m.row * WIDE * 4)
      // тень: каждая часть тела это палочка с толщиной, видимая со стороны солнца
      let o = m.row * SHADE * 4; const n = this.slope(m.body.at.x, m.body.at.z); const long = (m.head.H * 1.15) / flat; const G = m.body.at; c[o++] = G.x - S.x / L * long * 0.44; c[o++] = G.y + 0.02 - (n.x * (-S.x / L * long * 0.44) + n.z * (-S.z / L * long * 0.44)) / n.y; c[o++] = G.z - S.z / L * long * 0.44; c[o++] = long * 0.56 + 0.35; c[o++] = n.x; c[o++] = n.y; c[o++] = n.z; c[o++] = m.head.H * 0.62; let k = 0
      for (const [b0, p0, b1, p1, r0, r1] of m.caps) { m.body.point(b0, p0, a1); m.body.point(b1, p1, a2); c[o++] = a1.dot(X); c[o++] = a1.dot(Y); c[o++] = a2.dot(X); c[o++] = a2.dot(Y); c[o++] = r0; c[o++] = r1; c[o++] = a1.dot(S); c[o++] = a2.dot(S); k++ } for (; k < CAPS; k++) { c[o + 4] = 0; o += 8 }
    }
    this.bones.needsUpdate = this.caps.needsUpdate = true
  }
  slope (x, z) { const f = this.land.height ? (a, b) => this.land.height(a, b) : () => 0; const e = 0.6; return norm.set(f(x - e, z) - f(x + e, z), 2 * e, f(x, z - e) - f(x, z + e)).normalize() }
  // кого как рисовать: вблизи всё и мазки, дальше сетка полегче
  pick (near = this.near) {
    let any = 0; for (const { men, lods, dabs } of this.kinds.values()) { const lists = [[], [], []]; const close = []; for (const m of men) { if (!m.seen || !this.on) continue; any++; const l = m.d < 16 * near ? 0 : m.d < 48 * near ? 1 : 2; lists[l].push(m.row); if (m.d < 14 * near + 1) close.push(m.row) } lods.forEach((q, i) => fill(q, lists[i])); fill(dabs, close); dabs.material.uniforms.uNear.value = 14 * near }
    this.shade.visible = any > 0; return any
  }
  get triangles () { let n = 0; for (const m of this.meshes) if (m.visible) n += m.geometry.drawRange.count / 3 * m.geometry.instanceCount; return n }
}

const a1 = V(); const a2 = V(); const norm = V(); const wider = new T.Sphere()
const pick = m => ({ glslVersion: m.glslVersion, uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, side: T.DoubleSide })
function rows (g, n, material, order) { const a = new T.InstancedBufferAttribute(new Float32Array(n), 1); a.setUsage(T.DynamicDrawUsage); g.setAttribute('iRow', a); g.instanceCount = 0; const m = still(g, material, order); m.visible = false; m.userData.row = a; return m }
function fill (m, list) { const a = m.userData.row; list.forEach((r, i) => { a.array[i] = r }); a.needsUpdate = true; m.geometry.instanceCount = list.length; m.visible = list.length > 0 }
// моргает раз в несколько секунд, иногда дважды
function blink (t, seed) { const p = 3.7 + (seed * 1.37 % 1.9); const k = Math.floor(t / p + seed * 0.31); const h = Math.abs(Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453) % 1; const s = (t / p + seed * 0.31 - k) * p - h * 1.6; const one = q => q < 0 || q > 0.20 ? 0 : q < 0.07 ? q / 0.07 : q < 0.10 ? 1 : 1 - (q - 0.10) / 0.10; return clamp(one(s) + (h > 0.7 ? one(s - 0.32) : 0)) }
// палочки с толщиной для тени
function solids (h, id, who) {
  const J = h.joints; const at = n => V(...J[id[n]]); const k = h.H / 1.72; const hc = V(...h.hc); const L = [['pelvis', at('pelvis').add(V(0, -0.02, 0)), 'chest', at('neck').add(V(0, -0.09 * k, 0.01)), 0.115 * k, 0.125 * k], ['head', hc.clone().add(V(0, -0.05, 0.01)), 'head', hc.clone().add(V(0, who === 'grisha' ? 0.13 : 0.045, -0.005)), 0.078 * h.S, (who === 'grisha' ? 0.068 : 0.092) * h.S], ['chest', at('neck').add(V(0, -0.08, 0)), 'head', hc.clone(), 0.055 * k, 0.055 * k]]
  for (const s of 'LR') { L.push(['arm' + s, at('arm' + s), 'fore' + s, at('fore' + s), 0.058 * k, 0.055 * k], ['fore' + s, at('fore' + s), 'hand' + s, at('hand' + s), 0.052 * k, 0.042 * k], ['shin' + s, at('shin' + s), 'foot' + s, at('foot' + s), (who === 'mal' ? 0.036 : 0.056) * k, 0.042 * k], ['foot' + s, at('foot' + s).add(V(0, -0.03, -0.02)), 'foot' + s, at('foot' + s).add(V(0, -0.045 * k, 0.13 * k)), 0.04 * k, 0.036 * k]) }
  if (who === 'darya') { L.push(['pelvis', at('waist'), 'pelvis', V(0, 0.30, 0), 0.12, 0.235], ['prop1', V(-0.72, -0.04, 0.03), 'prop1', V(0.72, -0.04, 0.03), 0.018, 0.018]); for (const p of ['prop2', 'prop3']) L.push([p, V(0, -0.56, 0), p, V(0, -0.40, 0), 0.10, 0.125]) } else { const low = who === 'mal' ? 0.44 : 0.86; L.push(['pelvis', at('pelvis'), 'pelvis', V(0, low, 0), 0.11 * k, (who === 'mal' ? 0.135 : 0.165)]); if (who === 'grisha') L.push(['thighL', at('thighL'), 'thighL', at('shinL'), 0.085, 0.065], ['thighR', at('thighR'), 'thighR', at('shinR'), 0.085, 0.065], ['prop1', V(0, 0, 0), 'prop1', V(0, 1.24, 0), 0.016, 0.016], ['prop1', V(0.02, 1.235, 0), 'prop1', V(-0.6, 1.22, 0), 0.03, 0.02]); else L.push(['prop1', V(0, 0, 0), 'prop1', V(0, 0.03, 0.8), 0.008, 0.005]) }
  return L.slice(0, CAPS)
}

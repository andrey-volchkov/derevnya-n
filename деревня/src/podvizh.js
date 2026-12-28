// Вещи, которые двигаются, растут или появляются по ходу рассказа: яма, куча, венцы сруба, лопата в руках, портрет на плечах.
// Модели те же, что в veshchi.js (prep/veshchi.py), но каждая своей сеткой: её можно двигать каждый кадр. Тень дома и плетни бросают общую, один раз; этим вещам считаем свою, полоской по земле.
import { T, U, V, mat, quads, still } from './core.js'
import { own, wipe } from './ruka.js'
import { Trail } from './zhivnost.js'

const MOST = 32; const LIFT = 0.045
const PIECE_V = 'uniform mat3 uTurn; in vec4 position, aN, aC; in vec2 aU; out vec3 vP, vN, vC; out vec2 vU; out float vA, vK; void main() { vec4 w = modelMatrix * vec4(position.xyz, 1.); vP = w.xyz; vN = normalize(uTurn * aN.xyz); vC = toLin(aC.rgb); vA = aC.a; vU = aU * .002; vK = position.w * 32.767; gl_Position = projectionMatrix * viewMatrix * w;\n#ifdef IZBA\ngl_Position = sunk(gl_Position);\n#endif\n}'
// тень: четыре угла, куда падают четыре точки вещи; края мягкие
const VEIL_V = /* glsl */`uniform vec4 uSpot[${MOST * 4}]; out vec2 vQ; out vec3 vP; flat out float vS; void main() { int t = gl_InstanceID, k = gl_VertexID & 3; vec4 A = uSpot[t * 4]; if (A.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); vQ = vec2(0.); vP = vec3(0.); vS = 0.; return; } vec3 P = uSpot[t * 4 + k].xyz; P.y += .03; vQ = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); vP = P; vS = A.w;
  vec3 E = uEye - P; float d = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(P + E / d * min(clamp(.13 / max(E.y / d, .03), .3, 2.2), d * .3), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const VEIL_F = /* glsl */`in vec2 vQ; in vec3 vP; flat in float vS; out vec4 o; void main() { vec3 k = texture(uDaub, vP.xz / 1.1).rgb; vec2 a = abs(vQ) + (k.rb - .5) * .16; float sh = (1. - smoothstep(.72, .98, a.x)) * (1. - smoothstep(.72, .98, a.y)) * min(1., vS); sh *= sunSoft(vP + vec3(0., .12, 0.), .1) * cloud(vP.xz) * sunny(); o = vec4(mix(vec3(1.), vec3(.50, .56, .74), sh * .9), 1.); }`

/** общая для всех подвижных вещей тень */
export class Veil {
  constructor (land, solidF) {
    this.land = land; this.solidF = solidF; this.n = 0; this.spots = Array.from({ length: MOST * 4 }, () => new T.Vector4()); this.meshes = []
    this.mesh = still(quads(1, 0, MOST), mat(VEIL_V, VEIL_F, { uniforms: { uSpot: { value: this.spots } }, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }), 62); this.meshes.push(this.mesh)
  }
  // куда падает тень точки: идём по лучу, пока не уйдём под землю, и уточняем место. Склон бывает круче луча, поэтому шагами
  fall (p, out, w) {
    const S = U.uSun.value; const under = k => p.y - S.y * k < this.land.height(p.x - S.x * k, p.z - S.z * k); let a = 0; let b = 0; if (!under(0)) { while (b < 30 && !under(b)) { a = b; b += 0.35 } for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (under(m)) b = m; else a = m } }
    const x = p.x - S.x * b; const z = p.z - S.z * b; return out.set(x, this.land.height(x, z), z, w)
  }
}

export class Piece {
  /** shade: четыре точки вещи, от которых ложится тень, в её осях [вперёд, влево, вверх], по кругу; можно несколько таких четвёрок подряд. air: вещь висит, и пятна касания под ней нет */
  constructor (pk, name, veil, shade = null, air = false) {
    const I = pk.head.veshchi[name]; this.I = I; const g = this.g = new T.BufferGeometry(); for (const [a, k] of [['position', 'p'], ['aN', 'n'], ['aC', 'c'], ['aU', 'u']]) g.setAttribute(a, pk.at(`${name}.${k}`)); g.setIndex(pk.at(name + '.i')); this.from = I.n.map((n, i) => I.n.slice(0, i).reduce((a, b) => a + b, 0) * 3); g.setDrawRange(0, I.n[0] * 3)
    this.turn = new T.Matrix3(); this.mesh = still(g, mat(PIECE_V, veil.solidF, { uniforms: { uTurn: { value: this.turn } } }), 14); this.mesh.visible = false; this.veil = veil; this.rows = shade ? shade.length / 4 : 0; this.row = shade ? veil.n : -1; veil.n += this.rows; if (veil.n > MOST) throw new Error('мало места для теней'); this.shade = shade; this.m = new T.Matrix4(); this.hand = own(pk, name, this.m, air); if (this.hand.length) this.mesh.add(...this.hand); veil.meshes.push(this.mesh)
  }
  hide () { this.mesh.visible = false; for (let i = 0; i < this.rows; i++) this.veil.spots[(this.row + i) * 4].w = 0 }
  gone () { this.g.dispose(); this.mesh.material.dispose(); wipe(this.hand) }
  /** поставить: место в браузере, оси вещи (вперёд, влево, вверх), рост по каждой, насколько густа тень */
  pose (p, f, l, u, size = 1, tall = size, dark = 1) {
    const h = this.I.half; const m = this.m; m.set(f.x * size, u.x * tall, -l.x * size, p.x, f.y * size, u.y * tall, -l.y * size, p.y, f.z * size, u.z * tall, -l.z * size, p.z, 0, 0, 0, 1); this.turn.setFromMatrix4(m); this.mesh.matrix.copy(m); this.mesh.matrix.scale(s3.set(h, h, h)); this.mesh.matrixWorldNeedsUpdate = true; this.mesh.visible = true
    if (this.row >= 0) this.shade.forEach(([a, b, c], i) => this.veil.fall(q0.set(a, c, -b).applyMatrix4(m), this.veil.spots[this.row * 4 + i], dark)); return this
  }
  /** поставить на землю в точку карты: deg куда повёрнута, против часовой от востока, up выше земли */
  stand (x, y, deg = 0, { size = 1, tall = size, up = 0, dark = 1 } = {}) { const a = deg * Math.PI / 180; f0.set(Math.cos(a), 0, -Math.sin(a)); l0.set(-Math.sin(a), 0, -Math.cos(a)); return this.pose(p0.set(x, this.veil.land.height(x, -y) + up, -y), f0, l0, UP, size, tall, dark) }
  /** вдали хватает простой сетки */
  far (eye) { if (!this.mesh.visible) return; const e = this.mesh.matrix.elements; const d = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z); const l = d < 40 ? 0 : d < 110 ? 1 : 2; if (l !== this.lod) { this.lod = l; this.g.setDrawRange(this.from[l], this.I.n[l] * 3) } }
}
const UP = V(0, 1, 0); const s3 = V(0, 0, 0); const q0 = V(0, 0, 0); const f0 = V(0, 0, 0); const l0 = V(0, 0, 0); const p0 = V(0, 0, 0); const a1 = V(0, 0, 0); const a2 = V(0, 0, 0)

// Четверо несут портрет барина. Идут замкнутым путём, рама едет на плечах, все четверо держат строй вокруг неё. Кто стоит у дороги с пометкой bows, снимает перед портретом шапку. Находка 6 из ДЕТАЛИ.md
export class Carry {
  constructor (pk, veil, folk, { way, v = 0.85, high = 1.48 }) { this.late = 0; this.way = new Trail([...way, way[0]]); this.long = this.way.long; this.v = v; this.turn = this.long / v; this.high = high; this.land = veil.land; this.bows = folk.men.filter(m => m.bows); this.piece = new Piece(pk, 'portret', veil, [[-0.95, 0, 0.3], [0.95, 0, 0.3], [0.95, 0, 2.6], [-0.95, 0, 2.6]]) }
  /** где середина рамы и куда идут в секунду t */
  spot (t) { const d = (((t + this.late) * this.v) % this.long + this.long) % this.long; const L = this.long; const at = (q, o) => this.way.at((q + L) % L, o); at(d, a1); at(d - 1.4, p0); at(d + 1.4, a2); f0.copy(a2).sub(p0).setY(0).normalize(); l0.set(f0.z, 0, -f0.x); return d }
  man (m, t) { const d = this.spot(t); const [u, v] = m.post; const a = m.act; m.at.copy(a1).addScaledVector(f0, u).addScaledVector(l0, v); m.at.y = this.land.height(m.at.x, m.at.z) + LIFT; m.yaw = Math.atan2(f0.x, f0.z); m.go = 1; m.mix = 0; m.ph = ((d / (a.speed * a.time * m.tall) + m.row * 0.31) % 1) * a.frames; return m }
  step (t) {
    this.spot(t); const h = q => this.land.height(a1.x + f0.x * q, a1.z + f0.z * q); const y0 = h(-1.45); const y1 = h(1.45); const tilt = (y1 - y0) / 2.9; const f = f0.clone().addScaledVector(UP, tilt).normalize(); const l = l0.clone(); const u = UP.clone().addScaledVector(f0, -tilt).addScaledVector(l, 0.02 * Math.sin(t * 3.1)).normalize()
    for (const m of this.bows) { const d = Math.hypot(m.at.x - a1.x, m.at.z - a1.z); if (!m.bare && d < 10) { m.bare = true; m.doff = t; m.don = Infinity } else if (m.bare && d > 13) { m.bare = false; m.don = t } }
    this.piece.pose(p0.set(a1.x, (y0 + y1) / 2 + LIFT + this.high + 0.012 * Math.sin(t * 6.4), a1.z), f, l, u) }
}

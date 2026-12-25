// Два предмета для перехода из 1837 года в 1861-й (sad.js): клин журавлей над головой и ветка яблони у самых глаз.
// Ветка одна на весь переход, и всё, что с ней бывает, уже в ней есть: августовский лист, снег на тех же местах и цветы из-под этого снега. Что сейчас видно, решают числа в set().
// Лепятся прямо здесь из нескольких тысяч граней: в файлах построек их нет, после перехода память освобождается.
//   const w = new Klin(scene); w.set(V, az, mult); w.gone()        // вожак где, куда летят (градусы от севера по часовой)
//   const b = await Vetka.make(eye, az, el, far, size); scene.add(b.mesh); b.set({ gold, tear, snow, thaw, sway, shake }); b.gone()
import { T, U, V, col, mat, rng, still } from './core.js'

const tone = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k); const hue = h => col(h).toArray()

// сетка из кусочков: лист с двумя направлениями и круглый стебель. more: два числа на вершину, каждый предмет понимает их по-своему.
// pen(u, v): откуда эта вершина растёт (x, y, z), что это за вещь и её очередь от 0 до 1; нужен только ветке
class Clay {
  constructor () { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.o = []; this.k = []; this.pen = null }
  sheet (nu, nv, at, paint, more) {
    const from = this.p.length / 3; const e = 0.01
    for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++) { const u = a / nu; const v = b / nv; const p = at(u, v); const du = at(u + e, v).sub(at(u - e, v)); const dv = at(u, v + e).sub(at(u, v - e)); const n = du.cross(dv).normalize(); this.p.push(p.x, p.y, p.z); this.n.push(n.x || 0, n.y || 0, n.z || 0); this.c.push(...paint(u, v)); this.m.push(...more(u, v)); if (this.pen) { const [x, y, z, kind, turn] = this.pen(u, v); this.o.push(x, y, z); this.k.push(kind, turn) } }
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const k = from + a * (nv + 1) + b; this.i.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2) }
  }
  /** труба вдоль линии: at(u) середина, r(u) радиус */
  tube (nu, nv, at, r, paint, more) { const e = 0.01; this.sheet(nu, nv, (u, v) => { const o = at(u); const d = at(u + e).sub(at(u - e)).normalize(); const x = Math.abs(d.y) < 0.9 ? V(0, 1, 0).cross(d).normalize() : V(1, 0, 0).cross(d).normalize(); const y = d.clone().cross(x); const a = v * 6.2832; return o.addScaledVector(x, Math.cos(a) * r(u)).addScaledVector(y, Math.sin(a) * r(u)) }, paint, more) }
  geometry () { const g = new T.InstancedBufferGeometry(); g.instanceCount = 1; const put = (k, a, n) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), n)); put('position', this.p, 3); put('aN', this.n, 3); put('aC', this.c, 3); put('aM', this.m, 2); if (this.pen) { put('aO', this.o, 3); put('aK', this.k, 2) } g.setIndex(new T.BufferAttribute(new Uint32Array(this.i), 1)); return g }
}

// ---------------------------------------------------------------- журавли
// x вперёд, y вверх, z вправо, метры. aM: какое крыло (-1, 0, 1) и запас
const crane = () => {
  const k = new Clay(); const [GREY, PALE, DARK, HEAD, BILL] = ['#8d929c', '#b9bcc2', '#24262e', '#3a3a42', '#8a7f6a'].map(hue); const none = () => [0, 0]
  // туловище, шея, голова с клювом одной трубой; ноги вытянуты назад
  const R = [[-0.62, 0.012], [-0.5, 0.07], [-0.25, 0.135], [0.05, 0.15], [0.3, 0.11], [0.45, 0.055], [0.7, 0.036], [0.98, 0.032], [1.05, 0.046], [1.12, 0.03], [1.16, 0.014], [1.3, 0.004]]
  const pick = u => { const q = Math.min(Math.max(u, 0), 1) * (R.length - 1); const i = Math.min(R.length - 2, Math.floor(q)); const f = q - i; return [R[i][0] + (R[i + 1][0] - R[i][0]) * f, R[i][1] + (R[i + 1][1] - R[i][1]) * f] }
  k.tube(22, 8, u => { const [x] = pick(u); return V(x + (u < 0 || u > 1 ? (u < 0 ? u : u - 1) : 0), x > 0.4 ? 0.02 * Math.sin((x - 0.4) * 3) : 0, 0) }, u => pick(u)[1], u => { const [x] = pick(u); return x > 1.13 ? BILL : x > 0.9 ? HEAD : x > 0.5 ? tone(PALE, HEAD, (x - 0.5) * 1.6) : x < -0.45 ? DARK : GREY }, none)
  for (const s of [-1, 1]) k.tube(4, 4, u => V(-0.42 - 0.75 * u, -0.03 + 0.03 * u, s * 0.035), () => 0.014, () => DARK, none)
  k.sheet(2, 4, (u, v) => V(-0.45 - 0.3 * u, 0.01, (v - 0.5) * (0.12 + 0.22 * u)), u => tone(GREY, DARK, u), none)
  for (const s of [-1, 1]) {
    const lead = z => 0.20 - 0.10 * Math.max(0, z - 0.5) + 0.05 * Math.sin(Math.min(1, z / 0.55) * 3.14); const back = z => -0.24 + 0.05 * Math.sin(z * 5) + 0.06 * Math.max(0, z - 0.55)
    k.sheet(8, 4, (u, v) => { const z = 0.06 + 0.90 * u; return V(lead(z) + (back(z) - lead(z)) * v, 0.05 + 0.03 * Math.sin(v * 3.1416), s * z) }, (u, v) => v > 0.72 ? DARK : tone(PALE, GREY, v + 0.3 * u), () => [s, 0])
    // пальцы крыла: шесть перьев врозь
    for (let i = 0; i < 6; i++) { const a = 0.13 - i * 0.055; const w = 0.027; k.sheet(3, 1, (u, v) => V(a + (0.05 - i * 0.045) * u + (v - 0.5) * 2 * w * (1 - 0.75 * u), 0.05 + 0.05 * u * u, s * (0.94 + (0.34 - Math.abs(i - 1.5) * 0.035) * u)), () => DARK, () => [s, 0]) }
  }
  return k.geometry()
}
const KLIN_V = /* glsl */`in vec3 position, aN, aC; in vec2 aM; in vec4 iAt; uniform vec3 uLead; uniform vec2 uGo; out vec3 vP, vN, vC;
void main() { vec3 p = position, n = aN; float w = uTime * 6.283 * (1.75 + .35 * fract(iAt.z * 7.7)) + iAt.z * 6.283, lazy = .35 + .65 * smoothstep(-.55, .1, sin(uTime * .42 + iAt.z * 11.)), a = lazy * .50 * sin(w) + .10, b = lazy * .62 * sin(w - .95) - .06;
  if (aM.x != 0.) { float s = abs(p.z), i = min(s, .52) - .06, o = max(s - .52, 0.), c = a + b; p.y += i * sin(a) + o * sin(c); p.z = aM.x * (.06 + i * cos(a) + o * cos(c)); float t = (s > .52 ? c : a) * aM.x; n = vec3(n.x, n.y * cos(t) - n.z * sin(t), n.y * sin(t) + n.z * cos(t)); }
  p.y -= lazy * .07 * sin(w); vec3 F = vec3(uGo.x, 0., -uGo.y), S = vec3(uGo.y, 0., uGo.x); vec3 at = uLead - F * (iAt.x + .5 * sin(uTime * .5 + iAt.z * 9.)) + S * (iAt.y + .35 * sin(uTime * .37 + iAt.z * 5.)) + vec3(0., .5 * sin(uTime * .45 + iAt.z * 13.) - .012 * iAt.x, 0.);
  vP = at + (F * p.x + S * p.z + vec3(0., p.y, 0.)) * iAt.w; vN = normalize(F * n.x + S * n.z + vec3(0., n.y, 0.)); vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`
const KLIN_F = /* glsl */`in vec3 vP, vN, vC; out vec4 o; void main() { vec3 n = normalize(vN), E = normalize(uEye - vP); if (dot(n, E) < 0.) n = -n; o = vec4(paint(vC, n, 1., .85, vec2(.5, .4 + .3 * vn(vP.xz * 9.)), vP), 1.); }`

export class Klin {
  constructor (scene) {
    // два плеча разной длины, один отстал и догоняет
    const r = rng(61); const g = crane(); const at = []; const add = (back, side) => at.push(back + r() * 0.7, side + (r() - 0.5) * 0.5, r(), 0.96 + 0.12 * r()); add(0, 0); for (let i = 1; i <= 9; i++) add(i * 2.5, i * 1.75); for (let i = 1; i <= 12; i++) add(i * 2.45, -i * 1.7); this.late = at.length / 4; add(52, 5)
    this.at = new T.InstancedBufferAttribute(new Float32Array(at), 4); g.setAttribute('iAt', this.at); g.instanceCount = at.length / 4; this.u = { uLead: { value: V(0, 0, 0) }, uGo: { value: new T.Vector2(0, 1) } }; this.mesh = still(g, mat(KLIN_V, KLIN_F, { uniforms: this.u }), 15); scene.add(this.mesh)
  }
  /** back: на сколько метров отстал последний */
  set (p, az, back) { this.u.uLead.value.copy(p); const a = az * Math.PI / 180; this.u.uGo.value.set(Math.sin(a), Math.cos(a)); this.at.setX(this.late, back); this.at.needsUpdate = true }
  show (on) { this.mesh.visible = on }
  gone () { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}

// ---------------------------------------------------------------- ветка: x вправо по кадру, y вверх, z от зрителя вглубь (метры), потом всё ставится перед камерой
// aM: насколько качается и насколько просвечивает. aO: откуда растёт. aK: что это (WOOD и дальше) и очередь: первыми меняются пучки у толстого конца, последними на кончике
const [WOOD, LEAF, CAP, BLOOM, SPRING, APPLE] = [0, 1, 2, 3, 4, 5]
const BARK = ['#38302e', '#544a45', '#7c746a'].map(hue); const [WHITE, BLUSH, ROSE, LIME, YOLK, GREEN, FRESH, RED] = ['#f6e6e2', '#eeb0ba', '#d4627f', '#b9c98a', '#dba02c', '#3f6a38', '#6f9448', '#bb3f60'].map(hue); const [LATE, OLIVE, FROST, COLD, RIPE, SIDE] = ['#4a6a34', '#75863c', '#f2f5fb', '#c9d6ea', '#b8392c', '#d9a53c'].map(hue)
function * grow () {
  const k = new Clay(); const r = rng(1861); const sway = p => Math.min(1, Math.max(0, (0.95 - p.x) / 1.6)) ** 1.5
  const line = p => Math.min(1, Math.max(0, (1.05 - p.x) / 1.45)); const pen = (o, kind, turn) => { k.pen = () => [o.x, o.y, o.z, kind, turn] }; const wood = () => { k.pen = (u, v) => [0, 0, 0, WOOD, 0] }; wood()
  const frame = w => { const x = (Math.abs(w.y) < 0.8 ? V(0, 1, 0) : V(1, 0, 0)).cross(w).normalize(); return [x, w.clone().cross(x)] }
  const flower = (o, w, size, open, pink) => {
    const [x, y] = frame(w); const s = sway(o); const turn = r() * 6.28
    for (let i = 0; i < 5; i++) {
      const a = turn + i * 1.2566 + (r() - 0.5) * 0.14; const d = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); const e = w.clone().cross(d); const lift = open + (r() - 0.5) * 0.18; const curl = 0.5 + r() * 0.8; const wide = 0.92 + r() * 0.2
      k.sheet(5, 4, (u, v) => { const q = (v - 0.5) * 2; const half = 0.56 * wide * Math.sin(Math.PI * Math.min(0.999, 0.10 + 0.78 * u)) ** 0.8; const rim = 1 - 0.10 * u * u * q * q; const out = (0.08 + 0.94 * u) * rim; return o.clone().addScaledVector(d, size * out * Math.cos(lift * (0.35 + 0.65 * u))).addScaledVector(e, size * half * q).addScaledVector(w, size * (out * Math.sin(lift * (0.35 + 0.65 * u)) + 0.16 * q * q * u - 0.12 * curl * u * u * u + 0.012 * i)) },
        (u, v) => { const q = Math.abs(v - 0.5) * 2; const c = tone(WHITE, BLUSH, Math.min(1, pink * (0.25 + 0.9 * u * u + 0.5 * q * q))); return u < 0.12 ? tone(LIME, c, u / 0.12) : tone(c, ROSE, 0.22 * pink * q * q * u) }, () => [s, 1])
    }
    for (let i = 0; i < 11; i++) { const a = r() * 6.28; const l = size * (0.26 + 0.16 * r()); const d = w.clone().multiplyScalar(0.9).addScaledVector(x, Math.cos(a) * 0.55).addScaledVector(y, Math.sin(a) * 0.55).normalize(); const tip = o.clone().addScaledVector(d, l); k.tube(1, 3, u => o.clone().addScaledVector(d, l * u), () => size * 0.012, () => tone(WHITE, LIME, 0.4), () => [s, 0.6]); k.tube(2, 4, u => tip.clone().addScaledVector(d, size * 0.075 * (u - 0.5)), u => size * 0.042 * Math.sin(Math.PI * Math.min(0.95, Math.max(0.05, u))), () => YOLK, () => [s, 0.2]) }
  }
  const stalk = (a, b, t = 0.0014) => { const m = a.clone().lerp(b, 0.5).add(V(0, 0.004, 0)); const c = new T.QuadraticBezierCurve3(a, m, b); k.tube(4, 5, u => c.getPoint(u), () => t, () => tone(GREEN, FRESH, 0.5), () => [sway(b), 0.4]) }
  const spur = (a, b) => k.tube(4, 6, u => a.clone().lerp(b, u), u => 0.0040 - 0.0008 * u, (u, v) => tone(BARK[1], BARK[2], 0.5 + 0.5 * Math.sin(u * 40 + v * 12)), () => [sway(b), 0])
  const bud = (o, w, size) => k.tube(6, 7, u => o.clone().addScaledVector(w, size * 1.5 * u), u => size * 0.62 * Math.sin(Math.PI * Math.min(0.985, Math.max(0.03, 0.08 + 0.9 * u))) ** 0.8, u => u < 0.22 ? GREEN : tone(RED, BLUSH, Math.max(0, u - 0.25) * 0.9), () => [sway(o), 0.5])
  const leaf = (o, d, up, long, c) => { const e = d.clone().cross(up).normalize(); const n = e.clone().cross(d); k.sheet(6, 4, (u, v) => { const q = (v - 0.5) * 2; return o.clone().addScaledVector(d, long * u).addScaledVector(e, long * 0.27 * Math.sin(Math.PI * Math.min(0.999, 0.03 + 0.95 * u)) ** 0.85 * q).addScaledVector(n, long * (0.10 * Math.abs(q) - 0.22 * u * u)) }, (u, v) => tone(c, FRESH, 0.5 * Math.abs(v - 0.5) * 2 + 0.2 * u), () => [sway(o), 0.8]) }
  // пучок держится за один отросток, поэтому лист, снег и цветы сменяют друг друга на одном месте
  const bunch = (o, dir, big = 1) => {
    const n = 5 + Math.floor(r() * 3); const [x, y] = frame(dir); const base = r() * 6.28; const turn = Math.min(1, 0.72 * line(o) + 0.28 * r())
    for (let i = 0; i < 5; i++) { const a = r() * 6.28; const d = dir.clone().multiplyScalar(0.35).addScaledVector(x, Math.cos(a)).addScaledVector(y, Math.sin(a)).normalize(); pen(o, SPRING, turn); leaf(o.clone().addScaledVector(d, 0.004), d, dir, 0.050 + 0.036 * r(), tone(GREEN, FRESH, r() * 0.6)) }
    pen(o, BLOOM, turn)
    for (let i = 0; i < n; i++) { const a = base + i * 2.399; const f = i ? 0.35 + 0.65 * (i / n) : 0.1; const d = dir.clone().addScaledVector(x, Math.cos(a) * f).addScaledVector(y, Math.sin(a) * f).normalize(); const p = o.clone().addScaledVector(d, (0.034 + 0.012 * r()) * big); const face = d.clone().add(V(0, 0.12, -0.55)).normalize(); stalk(o, p); flower(p, face, (0.0275 + 0.006 * r()) * big, 0.30 + 0.32 * r(), 0.35 + 0.65 * r()) }
    for (let i = 0; i < 2 + r() * 2; i++) { const a = r() * 6.28; const d = dir.clone().addScaledVector(x, Math.cos(a) * 0.9).addScaledVector(y, Math.sin(a) * 0.9).normalize(); const p = o.clone().addScaledVector(d, 0.030 + 0.014 * r()); stalk(o, p); bud(p, d, 0.0085 + 0.003 * r()) }
    // август: шесть-семь листьев, концы чуть повисли. Очередь у каждого своя: ветер обрывает их вразнобой
    for (let i = 0; i < 6 + r() * 2; i++) { const a = base + i * 2.399; const d = dir.clone().multiplyScalar(0.55).addScaledVector(x, Math.cos(a)).addScaledVector(y, Math.sin(a)).add(V(0, -0.35, 0)).normalize(); const at = o.clone().addScaledVector(d, 0.006); pen(at, LEAF, r()); leaf(at, d, V(0, 0.8, -0.6).addScaledVector(dir, 0.3).normalize(), (0.066 + 0.034 * r()) * big, tone(LATE, OLIVE, r() * 0.8)) }
    // снег: шапка сверху и комки вокруг, вместе такой же величины, как пучок цветов
    for (let i = 0; i < 5; i++) { const a = base + i * 1.45; const d = i ? dir.clone().multiplyScalar(0.55).addScaledVector(x, Math.cos(a) * 0.85).addScaledVector(y, Math.sin(a) * 0.85).normalize() : V(0, 0, 0); const c = o.clone().addScaledVector(d, 0.029 * big).add(V(0, i ? 0.007 : 0.015, 0)); clod(o, c, (i ? (0.018 + 0.010 * r()) * (d.y < -0.15 ? 0.72 : 1) : 0.034) * big, Math.min(1, turn * 0.9 + 0.1 * r())) }
  }
  // комок снега: приплюснутый, неровный
  const clod = (o, c, size, turn) => { const q = [r() * 6, r() * 6, r() * 6]; pen(o, CAP, turn); k.sheet(8, 10, (u, v) => { const a = Math.PI * Math.min(0.995, Math.max(0.005, u)); const b = v * 6.2832; const n = V(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); const lump = 1 + 0.10 * Math.sin(n.x * 3.1 + q[0]) + 0.09 * Math.sin(n.y * 4.3 + q[1]) + 0.08 * Math.sin(n.z * 3.7 + q[2]) + 0.04 * Math.sin((n.x + n.z) * 9 + q[0]); return c.clone().add(V(n.x * 1.12, n.y * 0.70, n.z * 1.05).multiplyScalar(size * lump)) }, u => tone(FROST, COLD, 0.75 * Math.max(0, u - 0.35)), () => [sway(o), 0.55]) }
  const apple = (o, dir, size) => { const p = o.clone().add(V(dir.x * 0.012, -0.030 - size, dir.z * 0.012)); const t = 0.1 + 0.8 * r(); pen(p, APPLE, t); stalk(o, p.clone().add(V(0, size * 0.8, 0)), 0.0011); k.sheet(10, 12, (u, v) => { const a = Math.PI * Math.min(0.995, Math.max(0.005, u)); const b = v * 6.2832; const R = size * (1 - 0.18 * Math.exp(-(((a) / 0.45) ** 2)) - 0.10 * Math.exp(-(((a - Math.PI) / 0.4) ** 2))); return p.clone().add(V(Math.sin(a) * Math.cos(b) * R, Math.cos(a) * R * 0.92, Math.sin(a) * Math.sin(b) * R)) }, (u, v) => tone(SIDE, RIPE, Math.min(1, Math.max(0, 0.5 + 0.6 * Math.sin(v * 6.28 + t * 9) + 0.12 * Math.sin(v * 60)))), () => [sway(o), 0.1]) }
  // снег поверх сучка: валик вдоль верхней стороны, местами его сдуло
  const cap = (c, r0, r1, n) => {
    const up = V(0, 1, 0); const hole = [r() * 9, r() * 9]; const at = u => { const q = Math.min(1, Math.max(0, u)); const o = c.getPoint(q); const d = c.getTangent(q); const n = up.clone().addScaledVector(d, -d.y).normalize(); const R = r0 + (r1 - r0) * q; const full = Math.max(0.08, 0.62 + 0.42 * Math.sin(q * 23 + hole[0]) + 0.26 * Math.sin(q * 57 + hole[1])); return { o: o.addScaledVector(n, R * 0.55), n, s: d.cross(n), R, h: (0.006 + R * 0.95) * full } }
    k.pen = u => { const q = at(u); return [q.o.x, q.o.y, q.o.z, CAP, line(q.o)] }
    k.sheet(n, 7, (u, v) => { const q = at(u); const a = Math.PI * (v * 1.16 - 0.08); return q.o.addScaledVector(q.n, q.h * Math.sin(a)).addScaledVector(q.s, (q.R * 0.95 + q.h * 0.35) * Math.cos(a)) }, (u, v) => tone(COLD, FROST, Math.sin(Math.PI * v)), u => [sway(at(u).o), 0.45]); wood()
  }
  const twig = function * (points, r0, r1, bunches) {
    const c = new T.CatmullRomCurve3(points, false, 'centripetal'); wood(); const knot = Array.from({ length: 5 }, () => r()); k.tube(points.length * 9, 8, u => c.getPoint(Math.min(1, Math.max(0, u))), u => (r0 + (r1 - r0) * u) * (1 + 0.10 * Math.sin(u * 47) + 0.22 * knot.reduce((s, q) => s + Math.exp(-(((u - q) / 0.018) ** 2)), 0)), (u, v) => tone(BARK[Math.floor(v * 7.9) % 2], BARK[2], 0.5 + 0.5 * Math.sin(u * 91 + v * 21)), u => [sway(c.getPoint(Math.min(1, Math.max(0, u)))), 0])
    for (const [u, dx, dy, dz, big] of bunches) { const p = c.getPoint(u); const d = V(dx, dy, dz).normalize(); const q = p.clone().addScaledVector(d, 0.022); wood(); spur(p, q); bunch(q, d, big); yield }
    cap(c, r0, r1, points.length * 11); yield
    return c
  }
  const main = yield * twig([V(1.75, -0.1, 2.3), V(1.35, 0.10, 1.35), V(0.98, 0.13, 0.62), V(0.66, 0.05, 0.16), V(0.28, 0.02, 0.0), V(-0.08, -0.01, -0.03), V(-0.36, -0.07, 0.0)], 0.0175, 0.0042, [[0.500, 0.1, 0.8, -0.5, 1], [0.583, -0.2, -0.5, -0.6, 0.95], [0.650, -0.1, 0.9, -0.3, 1.1], [0.725, 0.1, -0.4, -0.8, 1], [0.783, -0.2, 0.9, -0.4, 1.15], [0.850, -0.1, -0.6, -0.5, 1], [0.908, 0, 0.8, -0.5, 1.1], [0.958, -0.4, -0.3, -0.7, 1], [1.000, -0.8, 0.2, -0.4, 1.15], [0.542, 0.2, -0.7, -0.6, 0.9], [0.692, -0.3, 0.3, -0.9, 0.95], [0.817, 0.3, -0.8, -0.6, 0.9], [0.883, 0.2, 0.2, -0.95, 1.05]])
  const a = main.getPoint(0.625); yield * twig([a, a.clone().add(V(-0.06, 0.08, -0.03)), a.clone().add(V(-0.15, 0.19, -0.04)), a.clone().add(V(-0.20, 0.30, -0.02))], 0.0062, 0.0028, [[0.45, 0.6, 0.4, -0.6, 0.95], [0.72, -0.8, 0.2, -0.5, 1], [1, -0.2, 0.9, -0.4, 1.1]])
  const b = main.getPoint(0.75); yield * twig([b, b.clone().add(V(-0.05, -0.07, 0.02)), b.clone().add(V(-0.13, -0.15, 0.03)), b.clone().add(V(-0.22, -0.19, 0.05))], 0.0052, 0.0026, [[0.5, 0.4, -0.5, -0.7, 0.9], [0.8, -0.5, 0.5, -0.7, 0.95], [1, -0.7, -0.4, -0.5, 1.05]])
  wood(); for (const [c, u, size] of [[main, 0.60, 0.024], [main, 0.79, 0.022], [main, 0.93, 0.020]]) apple(c.getPoint(u), V(0, 0, -1), size)
  return k.geometry()
}
// uAge: насколько пожелтел лист, сколько секунд его рвёт ветром, сколько налипло снега, насколько он сошёл; последние два от 0 до 1. uMove: как качает, как треплет. uBlow: куда срывает, метров в секунду
const VETKA_V = /* glsl */`in vec3 position, aN, aC, aO; in vec2 aM, aK; uniform mat4 uPut; uniform vec4 uAge; uniform vec2 uMove; uniform vec3 uBlow; out vec3 vP, vN, vC; out vec2 vU; out float vK;
float turn(float k, float from, float len) { return smoothstep(from, from + len, k); }
void main() { vec3 p = position, n = aN, c = aC, fly = vec3(0.); float w = aM.x * uMove.x, q = aK.y, kind = aK.x; vK = aM.y;
  if (kind == 1.) { float far = length(p - aO), k = turn(uAge.x, .55 * fract(q * 5.3), .45), dry = fract(q * 13.7); c = mix(c, mix(vec3(.60, .33, .045), vec3(.36, .13, .035), dry), k * (.55 + .45 * smoothstep(.0, .05, far)));
    p += aN * far * (.05 * uMove.x + .30 * uMove.y) * sin(uTime * (3. + 9. * uMove.y) + q * 40.);
    float t = uAge.y - q * 2.6; if (t > 0.) { if (t > 1.7) { gl_Position = vec4(2., 2., 2., 1.); vP = vN = vC = vec3(0.); vU = vec2(0.); return; } vec3 e = p - aO, ax = normalize(vec3(sin(q * 50.), cos(q * 31.), sin(q * 77. + 1.))); vec4 r = vec4(ax * sin(t * (2. + 4. * dry)), cos(t * (2. + 4. * dry))); p = aO + rot(r, e); n = rot(r, n); fly = uBlow * (.35 * t + .55 * t * t) + vec3(0., .5 * sin(q * 60.) * t, 0.); } }
  else if (kind == 5.) { float t = uAge.y - q * 1.3; if (t > .9) { gl_Position = vec4(2., 2., 2., 1.); vP = vN = vC = vec3(0.); vU = vec2(0.); return; } if (t > 0.) fly = vec3(.25 * uBlow.x * t * t, -4.9 * t * t, .25 * uBlow.z * t * t); }
  else if (kind == 2.) { float k = turn(uAge.z, .5 * fract(q * 7.9), .5) * (1. - turn(uAge.w, .55 * q + .05, .34)); p = aO + (p - aO) * k; p.y -= .006 * (1. - k); }
  else if (kind == 3.) { float k = turn(uAge.w, .55 * q, .32); c = mix(vec3(.86, .90, .97), c, smoothstep(.25, .95, k)); p = aO + (p - aO) * k; }
  else if (kind == 4.) { float k = turn(uAge.w, .55 * q + .16, .26); p = aO + (p - aO) * k; }
  p.y += w * (.016 * sin(uTime * 1.7) + .008 * sin(uTime * 3.1 + p.x * 9.)) + aM.x * uMove.y * (.010 * sin(uTime * 7.3 + p.x * 3.) + .004 * sin(uTime * 13.1 + p.x * 11.)); p.x += w * .007 * sin(uTime * 2.3 + p.y * 14.) + aM.x * uMove.y * .010 * (1. + sin(uTime * 5.9)); p.z += w * .012 * sin(uTime * 1.3 + 1.);
  vP = (uPut * vec4(p, 1.)).xyz + fly; vN = mat3(uPut) * n; vC = c; vU = position.xy * 3.1 + position.z; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`
const VETKA_F = /* glsl */`in vec3 vP, vN, vC; in vec2 vU; in float vK; out vec4 o;
void main() { vec3 n = normalize(vN), v = vP - uEye, E = normalize(-v); if (dot(n, E) < 0.) n = -n; vec3 k = texture(uDaub, vU).rgb; float s = dot(n, uSun); if (s < 0.) n = normalize(n - 1.45 * s * vK * uSun); o = vec4(paint(vC * mix(.88, 1.10, k.r), normalize(n + uSun * .3 * vK), 1., .92, mix(vec2(.5), k.rb, .5), vP), 1.); }`

export class Vetka {
  /** eye, az, el: откуда и куда смотрим, радианы; far: сколько до ветки метров; size: во сколько раз крупнее настоящей. Лепится частями, по пучку за раз, чтобы картинка не замирала */
  static async make (...a) { const g = grow(); for (;;) { const q = g.next(); if (q.done) return new Vetka(q.value, ...a); await new Promise(done => setTimeout(done)) } }
  constructor (shape, eye, az, el, far, size = 1) {
    const f = V(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); const x = V(Math.cos(az), 0, Math.sin(az)); const y = x.clone().cross(f); const o = eye.clone().addScaledVector(f, far); const m = new T.Matrix4().makeBasis(x, y, f).scale(V(size, size, size)).setPosition(o)
    this.u = { uPut: { value: m }, uAge: { value: new T.Vector4() }, uMove: { value: new T.Vector2(1, 0) }, uBlow: { value: V(5, -1, 2) } }; this.mesh = still(shape, mat(VETKA_V, VETKA_F, { uniforms: this.u }), 16)
  }
  /** gold: пожелтел лист; tear: секунд, как его рвёт; snow: налипло; thaw: сошло и расцвело (до 1.1); sway: качает; shake: треплет */
  set ({ gold = 0, tear = 0, snow = 0, thaw = 0, sway = 1, shake = 0 }) { this.u.uAge.value.set(gold, tear, snow, thaw); this.u.uMove.value.set(sway, shake) }
  show (on) { this.mesh.visible = on }
  gone () { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}

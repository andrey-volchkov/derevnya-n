// Звери и птицы, которые двигаются. Тела готовятся в prep/zhivnost.py, кто где живёт: LIFE в melochi.js, по годам, здесь: чем занят каждый, поза, тень и рисование.
// Скотина, гуси и куры стоят там же, где стояли на карте года. Место и поза считаются от времени, без памяти: в любую секунду известно, где кто, и перемотка ничего не ломает.
import { T, U, V, clamp, depth, lin, mat, mirror, quads, smooth, still } from './core.js'

const LIFT = 0.045; const TAU = Math.PI * 2; const CAPS = 6; const SHADE = 2 + CAPS * 2; const FAR = [15, 48, 330] // на землю поверх мазков; палочек и клеток на тень одного зверя; до какого расстояния какая сетка

// iT: место и рост; iR: куда повёрнут (косинус, синус), наклон вперёд и вбок; iA: шея, голова, взгляд вбок, хвост вбок; iB: размах ног, где они сейчас, насколько раскрыты крылья, взмах; iC: две краски, какой шаг (0 рысью, 1 вскачь, -1 ноги поджаты), хвост вверх
const BEAST_V = /* glsl */`uniform float uHalf; uniform vec4 uNeck, uLegs; uniform vec2 uTail; uniform vec3 uWing; in vec4 position, aN, aC, aJ, iT, iR, iA, iB, iC; out vec3 vP, vN, vC; out vec2 vU; out float vA;
vec2 spin(vec2 d, float a) { float c = cos(a), s = sin(a); return vec2(d.x * c - d.y * s, d.x * s + d.y * c); }
vec2 bend(vec2 p, vec2 o, float a) { return o + spin(p - o, a); }
vec3 dye(float d) { return toLin(vec3(floor(d / 65536.), mod(floor(d / 256.), 256.), mod(d, 256.)) / 255.); }
void main() { vec3 p = position.xyz * uHalf, n = aN.xyz / 127., w = aJ.yzw / 255.; int j = int(aJ.x + .5); vU = p.xy + p.z * .37; bool leg = j >= 2 && j <= 5;
  if (j == 1) { float y = iA.z * (w.y * .75 + w.x * .25); p.xz = bend(p.xz, vec2(uNeck.z, 0.), y); n.xz = spin(n.xz, y); p.xy = bend(p.xy, uNeck.zw, iA.y * w.y); p.xy = bend(p.xy, uNeck.xy, iA.x * w.x); n.xy = spin(n.xy, iA.x * w.x + iA.y * w.y); }
  else if (leg) { vec2 o = j < 4 ? uLegs.xy : uLegs.zw; float off = iC.z > .5 ? (j == 2 ? 0. : j == 3 ? .8 : j == 4 ? 3.3 : 4.) : (j == 3 || j == 4 ? 3.14159 : 0.), a = iB.x * sin(iB.y + off) * w.x; if (iC.z < -.5) p = vec3(o, 0.); else { p.xy = bend(p.xy, o, a); n.xy = spin(n.xy, a); } }
  else if (j == 6) { float a = iA.w * w.x; p.zy = bend(p.zy, vec2(0., uTail.y), a); n.zy = spin(n.zy, a); p.xy = bend(p.xy, uTail, iC.w * w.x); }
  else if (j > 6) { float s = j == 7 ? -1. : 1., a = iB.w * (.65 + .7 * w.x); vec3 W = vec3(uWing.xy, uWing.z * s), d = (p - W) * iB.z; vec2 q = spin(vec2(d.z * s, d.y), a); p = W + vec3(d.x, q.y, q.x * s); q = spin(vec2(n.z * s, n.y), a); n.yz = vec2(q.y, q.x * s); }
  if (!leg) { vec2 o = vec2(0., uLegs.w); p.xy = bend(p.xy, o, iR.z); n.xy = spin(n.xy, iR.z); p.zy = bend(p.zy, o, iR.w); n.zy = spin(n.zy, iR.w); }
  vP = vec3(p.x * iR.x + p.z * iR.y, p.y, p.z * iR.x - p.x * iR.y) * iT.w + iT.xyz; vN = vec3(n.x * iR.x + n.z * iR.y, n.y, n.z * iR.x - n.x * iR.y); vC = toLin(aC.rgb) * (aN.w > 1.5 ? dye(iC.y) : aN.w > .5 ? dye(iC.x) : vec3(1.)); vA = position.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); vec3 E = uEye - vP; float e = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(vP + E / e * min(.16, e * .2), 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const BEAST_F = /* glsl */`in vec3 vP, vN, vC; in vec2 vU; in float vA; out vec4 o; void main() {
#ifdef MIRROR
  if (vP.y < uClip) discard;
#endif
  vec3 n = normalize(vN), E = normalize(uEye - vP), k = texture(uDaub, vU / 1.1).rgb; if (dot(n, E) < 0.) n = -n; float g = dot(vC, vec3(.33)); vec3 a = mix(vec3(g), vC, 1.12) * 1.10; o = vec4(paint(a, n, sunSoft(vP + n * .10, .07) * cloud(vP.xz), mix(.42, 1., vA), mix(vec2(.5), k.rb, .7), vP), 1.); }`
// тень тех, кто ходит: прямоугольник на земле, в нём несколько палочек с толщиной, как у людей. У тех, кто стоит, тень общая с домами
const SHADE_V = /* glsl */`uniform highp sampler2D uCaps; out vec3 vP; flat out int vRow; void main() { int row = gl_InstanceID, k = gl_VertexID & 3; vec2 q = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); vec4 c = texelFetch(uCaps, ivec2(0, row), 0), n = texelFetch(uCaps, ivec2(1, row), 0); vRow = row; vP = c.xyz; if (c.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 L = normalize(vec3(uSun.x, 0., uSun.z)), S = vec3(-L.z, 0., L.x), P = c.xyz + L * (q.x * c.w) + S * (q.y * n.w); P.y -= (n.x * (P.x - c.x) + n.z * (P.z - c.z)) / n.y; vP = P; vec3 E = uEye - P; float d = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(P + E / d * min(clamp(.13 / max(E.y / d, .03), .3, 2.2), d * .3), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const SHADE_F = /* glsl */`uniform highp sampler2D uCaps; in vec3 vP; flat in int vRow; out vec4 o;
void main() { vec3 k = texture(uDaub, vP.xz / 1.1).rgb, P = vP + vec3(k.r - .5, 0., k.b - .5) * .04, X = normalize(vec3(-uSun.z, 0., uSun.x)), Y = cross(uSun, X); vec2 p = vec2(dot(P, X), dot(P, Y)); float s0 = dot(P, uSun), sh = 0.; for (int i = 0; i < ${CAPS}; i++) { vec4 S = texelFetch(uCaps, ivec2(2 + i * 2, vRow), 0), R = texelFetch(uCaps, ivec2(3 + i * 2, vRow), 0); if (R.x <= 0.) break; vec2 b = S.zw - S.xy; float h = sat(dot(p - S.xy, b) / max(dot(b, b), 1e-6)), s = mix(R.z, R.w, h) - s0, d = length(p - S.xy - b * h) - mix(R.x, R.y, h), f = .008 + .018 * max(s, 0.); sh = max(sh, (1. - smoothstep(-f, f, d)) * smoothstep(-.10, .0, s)); }
  sh *= sunSoft(vP + vec3(0., .12, 0.), .1) * cloud(vP.xz); o = vec4(mix(vec3(1.), vec3(.50, .56, .74), sh * (.86 + .14 * k.g)), 1.); }`

const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x) }; const wrap = (x, n) => (x % n + n) % n; const pack = h => parseInt(h.slice(1), 16)
const mix = (a, b, k) => a + (b - a) * k; const toward = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k; const facing = (dx, dz) => Math.atan2(-dz, dx) // куда повёрнут, если идёт на (dx, dz)
const EACH = ['iT', 'iR', 'iA', 'iB', 'iC']

/** тропа по точкам карты, сглаженная; место через d метров, до начала и после конца продолжается прямо */
export class Trail {
  constructor (points) { const c = new T.CatmullRomCurve3(points.map(([x, y]) => V(x, 0, -y)), false, 'centripetal'); this.long = c.getLength(); this.n = Math.max(40, Math.ceil(this.long * 4)); this.p = c.getSpacedPoints(this.n) }
  at (d, out) { const k = d / this.long * this.n; const i = clamp(Math.floor(k), 0, this.n - 1); return out.lerpVectors(this.p[i], this.p[i + 1], k - i) }
}

// ---------------------------------------------------------------- чем они заняты. s: место и поза, их читает видеокарта
const rest = s => { s.pitch = s.roll = s.neck = s.head = s.look = s.tail = s.up = s.amp = s.step = s.open = s.flap = 0; s.gait = 0 }
/** топчется на своём пятачке: постоял, перешёл на пару шагов, опять постоял. every сколько секунд на месте, v шаг; возвращает, насколько он сейчас стоит и сколько секунд */
function potter (b, t, { every, v, calm = 1 }) {
  const s = b.s; const P = every * (0.7 + 0.6 * hash(b.row, 1)); const u = (t + b.late) / P; const n = Math.floor(u); const f = (u - n) * P; const spot = (i, o) => { const r = b.room * calm * Math.sqrt(hash(b.row + 0.37, i)); const a = TAU * hash(b.row + 0.71, i); return o.set(b.x + Math.cos(a) * r, 0, b.z + Math.sin(a) * r) }
  spot(n - 2, q0); spot(n - 1, q1); spot(n, q2); const long = Math.hypot(q2.x - q1.x, q2.z - q1.z); const time = long / v; const k = clamp((f - 0.5) / Math.max(time, 0.01)); s.x = mix(q1.x, q2.x, k); s.z = mix(q1.z, q2.z, k); const was = long && b.room ? facing(q1.x - q0.x, q1.z - q0.z) : b.yaw; const to = long && b.room ? facing(q2.x - q1.x, q2.z - q1.z) : b.yaw
  s.yaw = toward(was, to, smooth(0, 0.6, f)); const go = k > 0 && k < 1 ? Math.min(1, (f - 0.5) * 4, (0.5 + time - f) * 4) : 0; b.go = go; s.amp = b.kin.swing * go; s.step = k * long / b.kin.stride * TAU; b.turn = n; return f - 0.5 - time
}
const peck = (x, fast) => { const c = x * fast % 1; return smooth(0, 0.3, c) * (1 - smooth(0.42, 0.75, c)) }
const LIVES = {
  // куры: клюют частыми ударами, между ними поднимают голову
  hen (b, t) { const s = b.s; const f = potter(b, t, { every: 6, v: 0.55 }); if (f > 0) { const wave = smooth(0.2, 0.5, f) * smooth(0.15, 0.3, Math.sin(f * 1.9 + b.late) * 0.5 + 0.5); const k = hash(b.row, b.turn) < 0.75 ? wave * (0.55 + 0.45 * peck(f + b.late, 2.3)) : 0; s.neck = -1.95 * k; s.head = -0.55 * k; s.pitch = -0.38 * k; s.look = (1 - k) * 0.7 * (hash(b.row, Math.floor(f * 1.3) + b.turn * 7) - 0.5) } else s.neck = -0.28 * Math.sin(s.step * 2) * b.go },
  // гуси пасутся: шея надолго вниз, потом вверх и по сторонам. Идут вперевалку
  goose (b, t, calm = 1) { const s = b.s; const f = potter(b, t, { every: 10, v: 0.45, calm }); s.roll = 0.10 * Math.sin(s.step) * b.go; if (f > 0) { const down = hash(b.row, b.turn) < 0.65 ? smooth(0.1, 0.8, f) * (1 - smooth(0.62, 0.72, Math.sin(f * 0.8 + b.late))) : 0; s.neck = -1.95 * down + 0.05; s.head = (-0.35 + 0.16 * Math.sin(f * 9)) * down; s.pitch = -0.10 * down; s.look = (1 - down) * 0.9 * Math.sin(f * 0.7 + b.late) } },
  // на воде: плывут не спеша, иногда вниз головой
  swim (b, t, calm = 1) { const s = b.s; const f = potter(b, t, { every: 9, v: 0.32, calm }); s.gait = -1; s.amp = 0; s.look = 0.5 * Math.sin(t * 0.5 + b.late * 3); s.neck = -0.12 * b.go * Math.sin(t * 5); if (f > 0 && calm === 1 && hash(b.row, b.turn) < 0.4) { const k = smooth(0.6, 1.3, f) * (1 - smooth(3.4, 4.1, f)); s.pitch = -1.45 * k; s.neck = -0.5 * k; s.roll = 0.12 * k * Math.sin(t * 7) } },
  // скотина: голова в траве, жуёт, хвост сгоняет мух; изредка кто-то поднимает голову и смотрит
  graze (b, t) {
    const s = b.s; s.x = b.x; s.z = b.z; s.yaw = b.yaw; const P = 13 + 9 * hash(b.row, 2); const u = (t + b.late) / P; const n = Math.floor(u); const f = (u - n) * P; const low = i => hash(b.row, i) < b.kin.greed ? 1 : 0; const k = mix(low(n - 1), low(n), smooth(0, 1.6, f)); s.neck = mix(b.kin.high, b.kin.low, k); s.head = mix(b.kin.chin, -0.15, k) + 0.045 * Math.sin(t * 5.2 + b.late) * (0.4 + 0.6 * k); s.look = (1 - k) * 0.55 * Math.sin(t * 0.33 + b.late) + k * 0.22 * Math.sin(t * 0.7 + b.late)
    const fly = smooth(0.55, 0.8, Math.sin(t * 0.61 + b.late * 1.7)); s.tail = 0.10 * Math.sin(t * 1.3 + b.late) + fly * 0.85 * Math.sin(t * 5.1); s.up = -fly * 0.25 },
  // запряжённая стоит и ждёт: переступает взглядом, кивает, отгоняет мух
  wait (b, t) { const s = b.s; s.x = b.x; s.z = b.z; s.yaw = b.yaw; const nod = smooth(0.72, 0.95, Math.sin(t * 0.47 + b.late * 2.3)); s.neck = 0.02 - 0.16 * nod * (1 + 0.5 * Math.sin(t * 4.6)); s.head = -0.05 - 0.1 * nod; s.look = 0.3 * Math.sin(t * 0.29 + b.late); const fly = smooth(0.55, 0.8, Math.sin(t * 0.61 + b.late * 1.7)); s.tail = 0.10 * Math.sin(t * 1.3 + b.late) + fly * 0.85 * Math.sin(t * 5.1); s.up = -fly * 0.25 },
  asleep (b, t) { const s = b.s; s.x = b.x; s.z = b.z; s.yaw = b.yaw; s.grow = 1 + 0.014 * Math.sin(t * 1.5) },
  still (b) { b.s.x = b.x; b.s.z = b.z; b.s.yaw = b.yaw },
  // собака на своём месте: походит у конуры, постоит, повиляет, полает
  yard (b, t) { const s = b.s; const f = potter(b, t, { every: 7, v: 0.9 }); s.tail = (0.25 + 0.3 * smooth(0, 0.4, Math.sin(t * 0.5 + b.late))) * Math.sin(t * 9); if (f > 0) { s.look = 0.6 * Math.sin(f * 0.8); if (hash(b.row, b.turn) < 0.5) bark(s, f, t) } }
}
const bark = (s, f, t) => { const k = smooth(0.2, 0.5, f) * (1 - smooth(3, 3.4, f)); const c = peck(t, 2.6) * k; s.neck = 0.25 * k + 0.30 * c; s.head = 0.25 * c; s.pitch = 0.10 * c; s.up = 0.2 * k }

// гуськом на пруд и обратно. Сначала пасутся у дома, потом выходят один за другим на тропу, плавают и той же тропой домой
class March {
  constructor ({ way, home = 40, swim = 60, v = 0.55, gap = 0.8, pool = 4 }, flock) {
    this.way = new Trail(way); Object.assign(this, { home, swim, v, gap, pool }); const end = this.way.p[this.way.n]; const L = this.way.long; this.flock = flock
    flock.forEach((b, i) => { b.march = this; b.order = i; b.sea = [end.x + pool * 0.9 * (hash(i, 5) - 0.5) * 2, end.z + pool * hash(i, 8)]; b.near = Math.hypot(b.x - this.way.p[0].x, b.z - this.way.p[0].z); b.off = Math.hypot(b.sea[0] - end.x, b.sea[1] - end.z) })
    const tail = (flock.length - 1) * gap; const a = Math.max(...flock.map(b => b.near)); const b_ = Math.max(...flock.map(b => b.off)); this.t1 = home + a / v; this.t2 = this.t1 + (L + tail + b_) / v + swim; this.t3 = this.t2 + b_ / v; this.turn = this.t3 + (L + tail + a) / v; this.L = L }      // во сколько первый на тропе, во сколько кончили плавать, во сколько первый на обратной тропе, весь круг
  live (b, t) {
    const T_ = wrap(t, this.turn); const lag = b.order * this.gap; const L = this.L; const back = T_ > this.t2; const d = back ? (T_ - this.t3) * this.v - lag : (T_ - this.t1) * this.v - lag; const from = back ? b.off : b.near; const to = back ? b.near : b.off
    if (d <= -from || d >= L + to) { // ещё или уже на месте: пятачок к выходу сжимается в точку, чтобы не было скачка
      const sea = back ? d <= -from : d >= L + to; const left = d <= -from ? (-from - d) / this.v : 9; const been = d >= L + to ? (d - L - to) / this.v : 9; const calm = Math.min(1, left / 5, been / 5); const x = b.x; const z = b.z; if (sea) [b.x, b.z] = b.sea; LIVES[sea ? 'swim' : 'goose'](b, t, calm); b.x = x; b.z = z; if (calm < 1) { const e = calm * calm * (3 - 2 * calm); this.place(b, d <= -from ? -from : L + to, back, q0, q1); b.s.yaw = toward(facing(q1.x, q1.z), b.s.yaw, e) } return }
    const s = b.s; this.place(b, d, back, q0, q1); s.x = q0.x; s.z = q0.z; s.yaw = facing(q1.x, q1.z); s.amp = b.kin.swing; s.step = d / b.kin.stride * TAU; s.roll = 0.11 * Math.sin(s.step); s.neck = 0.06 + 0.05 * Math.sin(s.step * 2); s.look = 0.35 * Math.sin(t * 0.6 + b.row) }
  // место через d метров от начала тропы: до неё от своего пятачка, после неё на свой
  place (b, d, back, out, dir) { const L = this.L; const spot = (d, o) => { const a = back ? b.sea : [b.x, b.z]; const c = back ? [b.x, b.z] : b.sea; const na = back ? b.off : b.near; const nc = back ? b.near : b.off; const on = q => this.way.at(back ? L - q : q, o); if (d < 0) { on(0); const k = clamp(-d / Math.max(na, 0.01)); o.x = mix(o.x, a[0], k); o.z = mix(o.z, a[1], k) } else if (d > L) { on(L); const k = clamp((d - L) / Math.max(nc, 0.01)); o.x = mix(o.x, c[0], k); o.z = mix(o.z, c[1], k) } else on(d); return o }; const w = 0.12 * Math.sin(d * 0.9 + b.order); spot(d - 0.3, a1); spot(d + 0.3, a2); dir.set(a2.x - a1.x, 0, a2.z - a1.z); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); dir.normalize(); spot(d, out); const edge = Math.min(1, Math.max(0, d) / 2, Math.max(0, L - d) / 2); out.x -= dir.z * w * edge; out.z += dir.x * w * edge }
}

// птицы. Грачи: кружат стаей, садятся, ходят по земле и опять снимаются
class Rooks {
  constructor (o, row) { Object.assign(this, { r: 22, h: 26, fly: 70, sit: 45, v: 9, spread: 6, ...o }); this.turn = this.fly + this.sit; this.seed = row * 13.7; [this.x, this.z] = [o.at[0], -o.at[1]] }
  circle (b, t, out) { const h = b.row * 1.31; const r = this.r * (0.8 + 0.4 * hash(b.row, 3)) + 2 * Math.sin(t * 0.31 + h); const a = t * this.v / this.r + b.order / this.n * TAU * 0.55 + 0.35 * Math.sin(t * 0.17 + h); return out.set(this.x + 3 * Math.sin(t * 0.09 + this.seed) + Math.cos(a) * r, this.top + 5 * (hash(b.row, 4) - 0.5) + 2.6 * Math.sin(t * 0.27 + h), this.z + 3 * Math.sin(t * 0.11 + 2) + Math.sin(a) * r) }
  live (b, t) {
    const s = b.s; const own = t + this.seed - b.order * 0.55; const f = wrap(own, this.turn); const down = 9; const air = f < this.fly ? smooth(0, 7, f) * (1 - smooth(this.fly - down, this.fly, f)) : 0; s.gait = 0
    if (!air) { b.x = b.nest[0]; b.z = b.nest[1]; b.fly = false; LIVES.hen(b, own); return }
    b.fly = true; const pos = (q, o) => { const g = wrap(q, this.turn); const k = g < this.fly ? smooth(0, 7, g) * (1 - smooth(this.fly - down, this.fly, g)) : 0; this.circle(b, q, o); o.x = mix(b.nest[0], o.x, k); o.z = mix(b.nest[1], o.z, k); o.y = mix(b.ground, o.y, k * (2 - k)); return o }
    pos(own, q0); pos(own - 0.12, a1); pos(own + 0.12, a2); const dx = a2.x - a1.x; const dz = a2.z - a1.z; const flat = Math.hypot(dx, dz); s.x = q0.x; s.z = q0.z; s.y = q0.y; s.yaw = facing(dx, dz); s.pitch = clamp(Math.atan2(a2.y - a1.y, Math.max(flat, 0.05)), -0.6, 0.7); s.roll = this.v > 0 ? 0.35 * air : -0.35 * air; s.gait = -1; const beat = Math.max(1 - air, smooth(-0.2, 0.3, Math.sin(t * 0.9 + b.row * 2.1))); s.open = Math.min(1, air * 6); s.flap = mix(0.16, 0.12 + 0.75 * Math.sin(t * 17 + b.row * 1.7), beat); if (f > this.fly - down * 0.4) s.gait = 0 }
}
// ласточки: каждая чертит над крышами свою петлю
class Swallows {
  constructor (o) { Object.assign(this, { r: 14, h: 10, v: 8.5, ...o }); [this.x, this.z] = [o.at[0], -o.at[1]] }
  live (b, t) {
    const s = b.s; const h = b.row * 2.399; const w = this.v / this.r * (0.85 + 0.3 * hash(b.row, 1)) * (b.order % 2 ? 1 : -1); const pos = (q, o) => o.set(this.x + this.r * (0.8 * Math.sin(q * w + h) + 0.42 * Math.sin(q * w * 1.73 + h * 2)), this.top + this.h * 0.22 * (Math.sin(q * w * 1.31 + h) + 0.6 * Math.sin(q * w * 2.2 + h * 3)), this.z + this.r * (0.7 * Math.cos(q * w * 0.83 + h) + 0.40 * Math.cos(q * w * 1.9 + h * 1.4)))
    pos(t, q0); pos(t - 0.05, a1); pos(t + 0.05, a2); pos(t + 0.22, q1); const dx = a2.x - a1.x; const dz = a2.z - a1.z; const ex = q1.x - q0.x; const ez = q1.z - q0.z; s.x = q0.x; s.y = q0.y; s.z = q0.z; s.yaw = facing(dx, dz); s.pitch = clamp(Math.atan2(a2.y - a1.y, Math.hypot(dx, dz)), -0.8, 0.8); s.roll = clamp((dx * ez - dz * ex) / Math.max(0.05, Math.hypot(dx, dz) * Math.hypot(ex, ez)) * 2.4, -1.1, 1.1); s.open = 1; s.flap = 0.12 + 0.7 * smooth(0, 0.4, Math.sin(t * 1.7 + h)) * Math.sin(t * 34 + h); b.fly = true }
}

// собака бежит за бричкой, потом сама возвращается домой по обочине. home: где живёт, from и run: с какого метра дороги и сколько бежит, edge: сколько от середины дороги до обочины
class Runner {
  constructor (o) { Object.assign(this, { run: 70, edge: 5.6, ...o }); this.home = [o.home[0], -o.home[1]] }
  live (b, t, teams) {
    const s = b.s; const o = teams?.teams.find(q => q.fast); if (!o) { LIVES.yard(b, t); return } const L = teams.line.long; const S0 = o.to > 0 ? this.from : L - this.from; const u = wrap(o.from + o.pace * t - S0 + L / 2, L) - L / 2; const v = o.pace; const back = 1.9; const stop = 2.6; const rest_ = (u - this.run) / v - stop; const home = u > this.run + stop * v; const side = d => mix(teams.aside(o, wrap(S0 + d - 3.3, L), t) + 0.5 * Math.sin(d * 0.16), this.edge, home ? smooth(0, 1.5, rest_) * smooth(0, 6, d) : 0); const on = (d, out) => { teams.along(o, S0 + d - 3.3, side(d), out); const k = 1 - smooth(0, 13, d); out.x = mix(out.x, this.home[0], k); out.z = mix(out.z, this.home[1], k); return out }
    const far = Math.max(0, rest_) * back; if (u < -1 || far > this.run + 1) { [b.x, b.z] = this.home; b.yaw = facing(...this.eye(teams, o, S0)); LIVES.yard(b, t); const near = smooth(-26, -8, u) * (u < 0 ? 1 : 0); if (near) { s.x = mix(s.x, b.x, near); s.z = mix(s.z, b.z, near); s.yaw = toward(s.yaw, b.yaw, near); s.amp *= 1 - near; bark(s, 1.5, t) } return }
    const d = u < this.run ? u : this.run - Math.max(0, far); on(d, q0); on(d - 0.4, a1); on(d + 0.4, a2); const sign = u < this.run + stop * v ? 1 : -1; s.x = q0.x; s.z = q0.z; s.yaw = facing((a2.x - a1.x) * sign, (a2.z - a1.z) * sign)
    if (u < this.run) { const ph = d / 1.15 * TAU; s.gait = 1; s.amp = 0.85; s.step = ph; s.pitch = 0.10 * Math.sin(ph + 0.6); s.hop = 0.07 * Math.max(0, Math.sin(ph)); s.neck = -0.15 + 0.25 * peck(t, 2.2); s.up = 0.25; s.tail = 0.2 * Math.sin(t * 11) } else if (rest_ < 0) { bark(s, (u - this.run) / v, t); s.tail = 0.5 * Math.sin(t * 10) } else { s.amp = 0.5; s.step = d / 0.62 * TAU; s.tail = 0.25 * Math.sin(t * 8); s.neck = -0.12; s.yaw = toward(s.yaw + Math.PI, s.yaw, smooth(0, 0.6, rest_)) } }
  eye (teams, o, S0) { teams.along(o, S0, 0, a1); return [a1.x - this.home[0], a1.z - this.home[1]] }
}

// Гусь гонит парня. Парень подошёл поближе, гусь зашипел и погнал его по улице; назад гусь идёт гордо, парень за ним, поодаль. И всё сначала
export class Chase {
  constructor ({ way, v = 5.2 }) { this.near = false; this.way = new Trail(way); this.v = v; this.D = this.way.long - 4; this.t0 = 3; this.t1 = this.t0 + this.D / v + 0.6; this.slow = 0.85; this.t2 = this.t1 + 3.2; this.t3 = this.t2 + (this.D - 2) / this.slow; this.t4 = this.t1 + 9; this.walk = 0.95; this.t5 = this.t4 + (this.D + 3) / this.walk; this.turn = Math.max(this.t3, this.t5) + 4 }
  ran (T_) { const q = T_ - this.t0; return q <= 0 ? 0 : q < 0.8 ? this.v * q * q / 1.6 : Math.min(this.D, this.v * (q - 0.4)) }      // с места не срывается, а разгоняется
  /** вечером гуси уже в хлеву, а там, где тропа идёт у самой камеры, погони нет (kadry.js) */
  get still () { return this.near || U.uEve.value > 0.3 }
  man (m, t) {
    m.away = this.still; const A = m.head.acts; const T_ = wrap(t, this.turn); m.rest = A.stoit; m.ph2 = wrap(t / m.rest.time, 1) * m.rest.frames; let d; let back = false; let go; let act = A.bezhit
    const over = 3 * smooth(this.t1 - 0.6, this.t1 + 1.1, T_); if (T_ < this.t4) { d = this.ran(T_) + over; go = smooth(this.t0 - 0.1, this.t0 + 0.35, T_) * (1 - smooth(this.t1 - 0.1, this.t1 + 0.9, T_)); back = T_ > this.t1 + 0.8 } else { act = this.walk_ ||= m.act; const w = Math.min(this.D + 3, (T_ - this.t4) * this.walk); d = this.D + 3 - w; back = T_ < this.t5 + 0.3; go = smooth(0, 0.5, T_ - this.t4) * (1 - smooth(-0.5, 0, T_ - this.t5)) }
    m.act = act; m.go = go; m.mix = 1 - go; this.way.at(d + 1, m.at); this.way.at(d + 0.6, a1); this.way.at(d + 1.4, a2); let yaw = Math.atan2(a2.x - a1.x, a2.z - a1.z); const k = T_ < this.t4 ? smooth(this.t1 + 0.8, this.t1 + 1.5, T_) : 1 - smooth(this.t5, this.t5 + 0.7, T_); yaw += Math.PI * k; m.yaw = yaw; m.at.y = this.land.height(m.at.x, m.at.z) + LIFT; const dist = back ? -d : d; m.ph = wrap(dist / (act.speed * act.time * m.tall), 1) * act.frames; return m
  }
  live (b, t) {
    b.away = this.still; const s = b.s; const T_ = wrap(t, this.turn); let d; let sign = 1; const gap = 1.7 - 0.55 * smooth(this.t0, this.t1, T_); s.gait = 0
    if (T_ < this.t1) { d = this.ran(T_) - gap; const run = smooth(this.t0 - 0.2, this.t0 + 0.4, T_) * (1 - smooth(this.t1 - 0.5, this.t1, T_)); const angry = Math.min(1, smooth(0.2, 1, T_)); s.neck = -0.95 * angry; s.head = 0.75 * angry; s.open = 0.55 * angry + 0.45 * run; s.flap = mix(0.35 + 0.1 * Math.sin(t * 6), 0.35 + 0.65 * Math.sin(t * 15), run); s.amp = 0.95 * run; s.step = d / 0.62 * TAU; s.roll = 0.12 * run * Math.sin(s.step); s.pitch = -0.08 * run; s.hop = 0.05 * run * Math.max(0, Math.sin(s.step * 2)) } else if (T_ < this.t2) { d = this.D - 1.15; const f = T_ - this.t1; const k = 1 - smooth(2.2, 2.8, f); s.pitch = 0.42 * smooth(0, 0.4, f) * k; s.open = k; s.flap = 0.3 + 0.8 * Math.sin(t * 13); s.neck = mix(-0.95, 0.15, smooth(0, 0.4, f)); s.head = mix(0.75, 0, smooth(0, 0.4, f)); sign = smooth(2.5, 3.2, f) } else if (T_ < this.t3) { d = this.D - 1.15 - (T_ - this.t2) * this.slow; s.amp = b.kin.swing * 1.1; s.step = d / b.kin.stride * TAU; s.roll = 0.15 * Math.sin(s.step); s.neck = 0.16; s.tail = 0; sign = 1.0001 } else { d = this.D - 1.15 - (this.t3 - this.t2) * this.slow; d = mix(d, -1.7, smooth(this.t3, this.turn - 1, T_)); sign = 1 - smooth(this.t3 + 1, this.t3 + 2, T_) + 1e-4; s.look = 0.5 * Math.sin(t); if (T_ < this.t3 + 1) s.amp = 0.3 }
    this.way.at(d + 1, q0); this.way.at(d + 0.7, a1); this.way.at(d + 1.3, a2); s.x = q0.x; s.z = q0.z; s.yaw = facing(a2.x - a1.x, a2.z - a1.z) + (T_ < this.t1 ? 0 : Math.PI * sign) }
}

// ---------------------------------------------------------------- кто как ходит и что ест. swing и stride: размах ног и длина двух шагов; low, high: шея у травы и поднятая
const KIN = {
  goose: { swing: 0.55, stride: 0.42, draft: 0.17 }, duck: { swing: 0.5, stride: 0.26, draft: 0.11 }, hen: { swing: 0.6, stride: 0.24 }, rook: { swing: 0.5, stride: 0.22 }, swallow: {}, dog: { swing: 0.5, stride: 0.62 }, dogs: {}, konura: {},
  cow: { low: -1.28, high: 0.32, chin: -0.25, greed: 0.72 }, sheep: { low: -1.25, high: 0.05, chin: -0.1, greed: 0.8 }, horse: { low: -0.55, high: 0.04, chin: -0.05, greed: 0.35 }, horseg: { low: 0, high: 0.22, chin: 0.08, greed: 0.8 }
}
const WALKS = /^(goose|duck|hen|dog)$/
// палочки с толщиной для тени: откуда, куда, толщина, что за часть (1 голова с шеей, 7 и 8 крылья)
const STICKS = {
  goose: [[-0.2, 0.31, 0, 0.12, 0.30, 0, 0.12, 0.14, 0], [0.19, 0.37, 0, 0.24, 0.62, 0, 0.055, 0.035, 1], [0.26, 0.64, 0, 0.36, 0.62, 0, 0.04, 0.015, 1], [0, 0.17, 0.05, 0.02, 0, 0.06, 0.02, 0.02, 0], [0.04, 0.37, -0.1, -0.05, 0.37, -0.62, 0.13, 0.05, 7], [0.04, 0.37, 0.1, -0.05, 0.37, 0.62, 0.13, 0.05, 8]],
  hen: [[-0.1, 0.22, 0, 0.05, 0.2, 0, 0.08, 0.09, 0], [0.09, 0.24, 0, 0.14, 0.38, 0, 0.05, 0.03, 1], [-0.12, 0.26, 0, -0.21, 0.35, 0, 0.05, 0.02, 0], [0, 0.12, 0.03, 0.01, 0, 0.03, 0.012, 0.012, 0]],
  dog: [[-0.27, 0.45, 0, 0.2, 0.45, 0, 0.12, 0.14, 0], [0.25, 0.51, 0, 0.42, 0.69, 0, 0.09, 0.075, 1], [0.45, 0.68, 0, 0.59, 0.65, 0, 0.045, 0.03, 1], [0.2, 0.4, 0.07, 0.2, 0.02, 0.07, 0.045, 0.028, 2], [-0.27, 0.4, -0.07, -0.29, 0.02, -0.07, 0.05, 0.028, 5], [-0.35, 0.53, 0, -0.46, 0.76, 0, 0.04, 0.035, 0]]
}
STICKS.duck = STICKS.goose.slice(0, 3).map(q => q.map((v, i) => i < 8 ? v * 0.66 : v)); STICKS.rook = STICKS.hen
// масти: у каждого вида несколько, раздаются по очереди. Рыжую шапку носит только Гриша, у собак рыжая шерсть, это другое
const COATS = {
  goose: [['#f3eee3', '#e6dfd0'], ['#f0eadd', '#d9d2c4'], ['#efe9dc', '#8f8b84']], duck: [['#8a7458', '#6b5a45'], ['#a59a86', '#2f5a41'], ['#7d6a50', '#5f5140']], hen0: [['#b4552a', '#5a2f1c'], ['#a84a22', '#2c2320']], hen1: [['#ece4d2', '#d8cdb6'], ['#e3dac6', '#6a5c4c']], hen2: [['#3c302a', '#241e1c'], ['#55402e', '#2c2320']],
  cow0: [['#7a4a30', '#e8e0d0']], cow1: [['#3a2a24', '#e8e0d0']], cow2: [['#a8683c', '#e8e0d0']], cow3: [['#d8c9ac', '#efe8da']], sheep0: [['#d9cfbb', '#4b4038']], sheep1: [['#8f8474', '#3a322c']], sheep2: [['#efe7d6', '#4b4038']], rook: [['#2a2a33', '#2a2a33'], ['#24242c', '#24242c']], swallow: [['#24304c', '#24304c']], horse: [['#7a4a2c', '#2a1b12']], horseg: [['#9c6a3c', '#2a1b12']]
}

/** вся живность года. figures: звери и птицы с карты, life: LIFE[год] из melochi.js, clear(x, z): сколько метров до ближайшей стены или плетня */
export class Zoo {
  constructor (pk, land, figures, life, clear = () => 9) {
    this.info = pk.head.zhivnost; this.pk = pk; this.land = land; this.life = life; this.meshes = []; this.mirrors = []; this.list = []; this.near = 1; const add = (kind, o) => { const b = { kind, row: this.list.length, order: 0, yaw: 0, room: 0, grow: 1, late: 40 * hash(this.list.length, 9), dye: COATS[kind]?.[0] || ['#ffffff', '#ffffff'], kin: KIN[kind], walks: WALKS.test(kind), go: 0, ball: new T.Sphere(V(0, 0, 0), 1), s: { x: 0, y: 0, z: 0, yaw: 0, grow: 1, hop: 0 }, ...o }; rest(b.s); this.list.push(b); return b }
    const room = (x, z, most) => clamp(clear(x, z) - 0.35, 0.05, most); const wet = (x, z) => land.height(x, z) < land.water - 0.1
    // ---- с карты: порода, место, поворот
    const flocks = []; const lost = (k, x, z) => k === 'hen' && clear(x, z) < 0; for (const [name, spots] of Object.entries(figures)) {
      const k = /^(goose|hen|cow|sheep|horse)/.exec(name)?.[1]; if (!k) continue; spots.forEach(([x, y, , rz, grow], i) => {
        const z = -y; if (lost(k, x, z)) return; const kind = k === 'horse' && life.grazing?.includes(name) ? 'horseg' : k; const sea = wet(x, z); const duck = k === 'goose' && sea && i % 3 === 1; const coats = COATS[duck ? 'duck' : k === 'goose' ? 'goose' : k === 'horse' ? kind : name] || COATS[name] || COATS[k + '0']; const born = duck ? 'duck' : kind
        const b = add(born, { x, z, yaw: rz, grow: grow * (k === 'hen' ? 1.08 : k === 'goose' ? 1.06 : 1), dye: coats[(this.list.length + i) % coats.length], room: k === 'goose' ? sea ? 4 : room(x, z, 0.9) : k === 'hen' ? room(x, z, 1.1) : 0, shy: k === 'hen' ? 1.5 : k === 'goose' && !sea ? 1.1 : 0, life: k === 'hen' ? LIVES.hen : k === 'goose' ? sea ? LIVES.swim : LIVES.goose : LIVES.graze }); if (k === 'goose' && !sea) flocks.push(b) }) }
    // ---- гуси, которые ходят на пруд: все, кто пасётся ближе near метров от начала тропы
    for (const o of life.marches || []) { const [x, y] = o.from; const mine = flocks.filter(b => Math.hypot(b.x - x, b.z + y) < (o.near || 5)).sort((a, b) => Math.hypot(a.x - o.way[0][0], a.z + o.way[0][1]) - Math.hypot(b.x - o.way[0][0], b.z + o.way[0][1])); const m = new March(o, mine); for (const b of mine) b.life = (q, t) => m.live(q, t) }
    // ---- кого поставили сами: лошади при карете, скотина в пруду, куры в углу. later: ждут за кадром, пока рассказ не снимет away (tserkov.js). act: zhdet в упряжке, иначе живёт как такие же с карты
    for (const o of life.stand || []) { const [x, y] = o.at; add(o.kind, { x, z: -y, yaw: (90 - (o.az || 0)) * Math.PI / 180, grow: o.tall || 1, room: o.room || 0, ...(o.dye ? { dye: o.dye } : {}), ...(o.later ? { later: true, away: true } : {}), life: o.act === 'zhdet' ? LIVES.wait : LIVES[o.kind] || LIVES.graze }) }
    // ---- собаки, конуры и птицы
    for (const o of life.dogs || []) { const [x, y] = o.at || o.home; const look = { x, z: -y, yaw: (90 - (o.az || 0)) * Math.PI / 180, dye: o.dye, grow: o.tall || 1 }; if (o.act === 'spit') add('dogs', { ...look, life: LIVES.asleep }); else if (o.act === 'begaet') { const r = new Runner(o); add('dog', { ...look, room: 0.8, life: (b, t, _, teams) => r.live(b, t, teams) }) } else { add('dog', { ...look, x: x + 1.5 * Math.sin((o.az || 0) * Math.PI / 180), z: -y - 1.5 * Math.cos((o.az || 0) * Math.PI / 180), room: 0.9, life: LIVES.yard }); add('konura', { ...look, grow: 1, life: LIVES.still }) } }
    for (const [i, o] of (life.rooks || []).entries()) { const f = new Rooks(o, i); f.n = o.n; f.top = land.height(f.x, f.z) + f.h; const [lx, ly] = o.land; for (let j = 0; j < o.n; j++) { const a = TAU * hash(j, 21 + i); const r = f.spread * Math.sqrt(hash(j, 33 + i)); const nest = [lx + Math.cos(a) * r, -ly + Math.sin(a) * r]; add('rook', { order: j, x: nest[0], z: nest[1], nest, ground: land.height(...nest) + LIFT, room: 0.9, grow: 1.12 + 0.12 * hash(j, 2), dye: COATS.rook[j % 2], life: (b, t) => f.live(b, t) }) } }
    for (const o of life.swallows || []) { const f = new Swallows(o); f.top = Math.max(land.height(f.x, f.z), land.water) + f.h; for (let j = 0; j < o.n; j++) add('swallow', { order: j, x: f.x, z: f.z, grow: 1.9, dye: COATS.swallow[0], life: (b, t) => f.live(b, t) }) }
    if (life.chase) { this.chase = new Chase(life.chase); this.chase.land = land; add('goose', { x: life.chase.way[0][0], z: -life.chase.way[0][1], grow: 1.22, dye: COATS.goose[0], life: (b, t) => this.chase.live(b, t) }) }
    // ---- сетки
    const count = {}; for (const b of this.list) count[b.kind] = (count[b.kind] || 0) + 1; this.kinds = new Map(Object.entries(count).map(([name, n]) => [name, this.kind(name, n)]))
    this.cast = this.list.filter(b => STICKS[b.kind] && b.life !== LIVES.swim); this.cast.forEach((b, i) => { b.lot = i }); const a = new Float32Array(SHADE * Math.max(1, this.cast.length) * 4); this.caps = new T.DataTexture(a, SHADE, Math.max(1, this.cast.length), T.RGBAFormat, T.FloatType); this.caps.internalFormat = 'RGBA32F'; this.caps.minFilter = this.caps.magFilter = T.NearestFilter; this.caps.needsUpdate = true
    this.shade = still(quads(1, 0, this.cast.length), mat(SHADE_V, SHADE_F, { uniforms: { uCaps: { value: this.caps } }, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }), 62); this.meshes.push(this.shade); this.axes = [V(0, 0, 0), V(0, 0, 0)]
  }
  mesh (name, from, n, count, material, order) { const g = new T.InstancedBufferGeometry(); for (const [a, k] of [['position', 'p'], ['aN', 'n'], ['aC', 'c'], ['aJ', 'j']]) g.setAttribute(a, this.pk.at(`${name}.${k}`)); g.setIndex(this.pk.at(name + '.i')); g.setDrawRange(from * 3, n * 3); for (const k of EACH) { const a = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a) } g.instanceCount = 0; const q = still(g, material, order); q.visible = false; return q }
  kind (name, count) {
    const I = this.info[name]; const u = { uHalf: { value: I.half }, uNeck: { value: new T.Vector4(...I.neck) }, uLegs: { value: new T.Vector4(...I.legs) }, uTail: { value: new T.Vector2(...I.tail) }, uWing: { value: V(...I.wing) } }; const m = mat(BEAST_V, BEAST_F, { uniforms: u }); let from = 0; const lods = I.n.map(n => { const q = this.mesh(name, from, n, count, m, 63); from += n; return q }); this.meshes.push(...lods); const k = { lods, n: [0, 0, 0], u, glass: null }
    if (/goose|duck|cow/.test(name)) { k.glass = this.mesh(name, I.n[0], I.n[1], count, mirror(BEAST_V, BEAST_F, { uniforms: u }), 14); this.mirrors.push(k.glass) } return k }
  /** те, кто не сходит с места, бросают обычную тень, вместе с домами: её рисуют один раз */
  shades () { const out = []; for (const [name, k] of this.kinds) { const mine = this.list.filter(b => b.kind === name && !b.later && !STICKS[name] && !/rook|swallow/.test(name)); if (!mine.length) continue; const q = this.mesh(name, 0, this.info[name].n[0], mine.length, depth(BEAST_V, { uniforms: k.u }), 10); mine.forEach((b, i) => { this.live(b, 0, []); this.write(q.geometry.attributes, i, b) }); q.geometry.instanceCount = mine.length; q.visible = true; out.push(q) } return out }
  write ({ iT, iR, iA, iB, iC }, i, b) { const s = b.s; b.tint ||= b.dye.map(pack); iT.setXYZW(i, s.x, s.y, s.z, b.grow * s.grow); iR.setXYZW(i, Math.cos(s.yaw), Math.sin(s.yaw), s.pitch, s.roll); iA.setXYZW(i, s.neck, s.head, s.look, s.tail); iB.setXYZW(i, s.amp, s.step % 628.3185, s.open, s.flap); iC.setXYZW(i, b.tint[0], b.tint[1], s.gait, s.up) }
  /** где зверь и что делает в секунду t. walkers: кто идёт мимо, от них куры и гуси шарахаются */
  live (b, t, walkers) {
    const s = b.s; rest(s); s.grow = 1; s.hop = 0; b.fly = false; b.life(b, t, 1, this.teams); if (b.fly) { if (b.kind === 'swallow') s.y = Math.max(s.y, this.land.height(s.x, s.z) + 1.4); return } if (b.shy && walkers.length && s.gait > -1) this.shun(b, t, walkers)
    const h = this.land.height(s.x, s.z); s.y = h + LIFT + s.hop; if (b.kin.draft) { const w = this.land.water - b.kin.draft * b.grow; if (s.y < w) { s.y = w + 0.012 * Math.sin(t * 1.7 + b.row); s.gait = -1; s.roll *= 0.3; if (b.life !== LIVES.swim) s.neck *= 0.3 } } }
  // отходит вбок от того, кто идёт на него, и возвращается, когда тот прошёл. От бегущего убегает, хлопая крыльями
  shun (b, t, walkers) {
    const s = b.s; let px = 0; let pz = 0; let hot = 0; for (const w of walkers) { const dx = s.x - w.x; const dz = s.z - w.z; if (Math.abs(dx) > 3.4 || Math.abs(dz) > 3.4) continue; const long = dx * w.fx + dz * w.fz; const side = -dx * w.fz + dz * w.fx; const wide = b.shy * w.wide; const k = smooth(3.2 * w.fast, 0.9, long) * smooth(-2.6, -0.8, long) * Math.max(0, 1 - Math.abs(side) / wide); if (k <= 0) continue; const sg = side >= 0 ? 1 : -1; const p = k * wide; px += -w.fz * sg * p; pz += w.fx * sg * p; if (long > 0.7) hot = Math.max(hot, Math.min(1, k * 2.2) * w.fast) }
    if (!px && !pz) return; const far = Math.hypot(px, pz); const most = Math.min(1, (b.room + 1) / far); s.x += px * most; s.z += pz * most; if (hot > 0.05) { const h = Math.min(1, hot); s.yaw = toward(s.yaw, facing(px, pz), h); s.neck = mix(s.neck, 0.1, h); s.pitch *= 1 - h; s.amp = Math.max(s.amp, 0.8 * h); s.step = t * 15 + b.row; if (hot > 1.05) { s.open = Math.min(1, (hot - 1) * 3); s.flap = 0.3 + 0.8 * Math.sin(t * 24 + b.row) } } }
  update (t, eye, frustum, folk = null, wet = false) {
    this.teams = folk?.teams; const walkers = this.walkers ||= []; let n = 0; const put = (x, z, fx, fz, wide, fast) => { const w = walkers[n] ||= {}; n++; w.x = x; w.z = z; w.fx = fx; w.fz = fz; w.wide = wide; w.fast = fast }
    if (folk) for (const m of folk.men) if (!m.gone && !m.sits && !m.ride && m.go > 0.3) { const run = m.act === m.head.acts.bezhit; put(m.at.x, m.at.z, Math.sin(m.yaw), Math.cos(m.yaw), 1, run ? 1.35 : 1) } if (this.teams) for (const o of this.teams.teams) if (o.show) put(o.place.x + o.cos * 3, o.place.z - o.sin * 3, o.cos, -o.sin, 1.6, 1.2); walkers.length = n
    const S = U.uSun.value; const flat = S.y / Math.hypot(S.x, S.z); for (const b of this.list) {
      this.live(b, t, walkers); const s = b.s; const g = b.grow; const r = (b.kind === 'cow' || b.kind[0] === 'h' && b.kind[1] === 'o' ? 1.7 : b.kind === 'sheep' ? 0.9 : 0.75) * g; b.ball.center.set(s.x, s.y + r * 0.45, s.z); b.ball.radius = r; b.d = eye ? b.ball.center.distanceTo(eye) : 1; const hid = b.away || b.off; b.seen = !hid && b.d < FAR[2] && (!frustum || frustum.intersectsSphere(b.ball)); b.cast = !b.off && b.lot !== undefined && b.d < 130 && !b.fly && s.gait > -1 && (!frustum || frustum.intersectsSphere(wide.set(b.ball.center, r + 0.8 * g / flat)))
    }
    this.sun(flat); this.wet = wet }
  // тени ходячих
  sun (flat) {
    const S = U.uSun.value; const [X, Y] = this.axes; X.set(-S.z, 0, S.x).normalize(); Y.crossVectors(S, X); const c = this.caps.image.data; const L = Math.hypot(S.x, S.z); let any = false
    for (const b of this.cast) {
      let o = b.lot * SHADE * 4; if (!b.cast) { c[o + 3] = 0; continue } any = true; const s = b.s; const g = b.grow * s.grow; const H = (b.kind === 'dog' ? 0.85 : b.kind === 'goose' ? 0.72 : 0.45) * g; const long = H / flat; const out = (b.kind === 'hen' ? 0.28 : 0.5) * g + 0.55 * g * s.open; const x = -S.x / L * long * 0.5; const z = -S.z / L * long * 0.5; const e = 0.4; const f = (a, d) => this.land.height(a, d); const nx = f(s.x - e, s.z) - f(s.x + e, s.z); const nz = f(s.x, s.z - e) - f(s.x, s.z + e); const nl = Math.hypot(nx, 2 * e, nz); const ny = 2 * e / nl
      c[o] = s.x + x; c[o + 1] = s.y - s.hop - LIFT + 0.055 - (nx * x + nz * z) / (2 * e); c[o + 2] = s.z + z; c[o + 3] = long * 0.5 + out; c[o + 4] = nx / nl; c[o + 5] = ny; c[o + 6] = nz / nl; c[o + 7] = out; o += 8; let n = 0
      for (const q of STICKS[b.kind]) { const part = q[8]; if (part > 6 && s.open < 0.1) continue; const k = part > 6 ? s.open : 1; this.point(b, q[0], q[1], q[2], part, a1); this.point(b, q[3], q[4], q[5], part, a2); c[o++] = a1.dot(X); c[o++] = a1.dot(Y); c[o++] = a2.dot(X); c[o++] = a2.dot(Y); c[o++] = q[6] * g * k; c[o++] = q[7] * g * k; c[o++] = a1.dot(S); c[o++] = a2.dot(S); n++ } if (n < CAPS) c[o + 4] = 0
    }
    this.any = any; if (any) this.caps.needsUpdate = true }
  /** точка тела в мире: те же сгибы, что в программе видеокарты, только без мелочей */
  point (b, x, y, z, part, out) {
    const s = b.s; const I = this.info[b.kind]; const g = b.grow * s.grow; if (part === 1) { const [ax, ay, hx, hy] = I.neck; if (x > hx - 0.01) [x, y] = turn(x, y, hx, hy, s.head); [x, y] = turn(x, y, ax, ay, s.neck) } else if (part >= 2 && part <= 5) { const f = part < 4 ? 0 : 2; const off = s.gait > 0.5 ? [0, 0.8, 3.3, 4][part - 2] : part === 3 || part === 4 ? Math.PI : 0; if (y < 0.1 * b.grow) [x, y] = turn(x, y, I.legs[f], I.legs[f + 1], s.amp * Math.sin(s.step + off)) } else if (part > 6) { const [wx, wy, wz] = I.wing; const sg = part === 7 ? -1 : 1; const l = (z * sg - wz) * s.open; const a = s.flap * (0.65 + 0.7 * clamp(l / 0.55)); x = wx + (x - wx) * s.open; y = wy + l * Math.sin(a); z = sg * (wz + l * Math.cos(a)) }
    if (!(part >= 2 && part <= 5)) [x, y] = turn(x, y, 0, I.legs[3], s.pitch); const c = Math.cos(s.yaw); const n = Math.sin(s.yaw); return out.set(s.x + (x * c + z * n) * g, s.y + y * g, s.z + (z * c - x * n) * g) }
  /** кого какой сеткой рисовать. Кто спрятан, того нет и в отражении */
  pick () {
    for (const k of this.kinds.values()) { k.n.fill(0); k.m = 0 } for (const b of this.list) { const k = this.kinds.get(b.kind); if (b.seen) { const d = b.d / b.grow; const l = d < FAR[0] * this.near ? 0 : d < FAR[1] * this.near ? 1 : 2; this.write(k.lods[l].geometry.attributes, k.n[l]++, b) } if (this.wet && k.glass && !b.away && !b.off && b.s.y < this.land.water + 4) this.write(k.glass.geometry.attributes, k.m++, b) }
    const fresh = (q, n) => { q.geometry.instanceCount = n; q.visible = n > 0; if (n) for (const k of EACH) q.geometry.attributes[k].needsUpdate = true }; for (const k of this.kinds.values()) { k.lods.forEach((q, i) => fresh(q, k.n[i])); if (k.glass) fresh(k.glass, k.m) } this.shade.visible = this.any }
}
const turn = (x, y, ox, oy, a) => { const c = Math.cos(a); const s = Math.sin(a); const dx = x - ox; const dy = y - oy; return [ox + dx * c - dy * s, oy + dx * s + dy * c] }
const q0 = V(0, 0, 0); const q1 = V(0, 0, 0); const q2 = V(0, 0, 0); const a1 = V(0, 0, 0); const a2 = V(0, 0, 0); const wide = new T.Sphere()

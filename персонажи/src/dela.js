// Чем человек занят. Каждое дело: where(t) ставит его на землю, pose(t) складывает позу. Всё зависит только от времени, поэтому кадр можно повторить.
import * as T from 'three'
import { V, clamp, ease, mix } from './telo.js'

const TAU = Math.PI * 2; const sin = Math.sin; const cos = Math.cos; const q = new T.Quaternion(); const e = new T.Euler(); const [a, b, c, d, f, g, w] = Array.from({ length: 7 }, () => V())
const turn = (x, y, z) => q.setFromEuler(e.set(x, y, z, 'YXZ')); const near = (from, to) => { let k = (to - from) % TAU; if (k > Math.PI) k -= TAU; if (k < -Math.PI) k += TAU; return k }
// медленное «живое» покачивание без повторов на глаз
const drift = (t, s) => sin(t * 0.61 + s) * 0.6 + sin(t * 0.37 + s * 2.1) * 0.4
// куда повернуть голову, чтобы смотреть в точку: поворот и наклон относительно тела
function toward (body, eye, out) { const h = body.head.hc; const dx = eye.x - body.at.x; const dz = eye.z - body.at.z; const dy = eye.y - body.at.y - h[1]; out[0] = near(body.yaw, Math.atan2(dx, dz)); out[1] = -Math.atan2(dy, Math.hypot(dx, dz)); return out }
const see = [0, 0]

// ---------------------------------------------------------------- шаг: нога стоит, пока тело проходит над ней, потом переносится
function gait (body, ph, m, { long, duty, lift, bob, sway = 0.02, lean = 0, low = 0.02, hipY = 0.10, width = 1 }) {
  const { id, rest, k } = body; const foot = s => { const p = ((s === 'L' ? ph : ph + 0.5) % 1 + 1) % 1; let z; let y = 0; let r; if (p < duty) { const u = p / duty; z = long * (0.5 - u); r = -0.30 * (1 - ease(0, 0.16, u)) + 0.62 * ease(0.62, 1, u) } else { const u = (p - duty) / (1 - duty); const s1 = u * u * (3 - 2 * u); z = long * (s1 - 0.5); y = lift * sin(Math.PI * Math.min(1, u * 1.08)) ** 1.2; r = mix(0.62, -0.30, ease(0.05, 0.85, u)) } return [z * m, y * m, r * m] }
  const L = foot('L'); const R = foot('R'); const up = -low - bob * cos(ph * 2 * TAU + 0.35) * m; const side = -cos(ph * TAU - duty * Math.PI) * sway * m; body.stance = [L, R]
  return { trunk: { x: -side, y: up * k, z: 0, pelvis: [lean * 0.35, -hipY * sin(ph * TAU + Math.PI / 2 - 0.4) * -m, -side * 1.2], waist: [lean * 0.4, 0, side], chest: [lean * 0.25, hipY * 1.3 * sin(ph * TAU + Math.PI / 2 - 0.4) * -m, 0] }, legs: () => { for (const [s, [z, y, r]] of [['L', L], ['R', R]]) { const an = rest[id['foot' + s]]; const heel = 0.05 * k; const toe = 0.15 * k; const h = r > 0 ? sin(r) * toe : sin(-r) * heel; body.leg(s, a.set(an.x * width, an.y + (y + h) * 1, an.z + z + (r > 0 ? (1 - cos(r)) * toe : 0)), b.set(s === 'L' ? 0.08 : -0.08, 0, 1), r) } } }
}

// ---------------------------------------------------------------- дорога по кругу с остановками. Точки в метрах карты: x на восток, y на север
class Way {
  constructor ({ way, speed, stops, late = 0 }) {
    const curve = new T.CatmullRomCurve3(way.map(([x, y]) => V(x, 0, -y)), true, 'centripetal'); this.pts = curve.getSpacedPoints(480); this.long = curve.getLength(); this.speed = speed; this.late = late; const r = 0.55; this.legs = []; let t = 0; let at = 0
    const marks = stops.map(s => ({ ...s, d: s.at * this.long })); marks.forEach((s, i) => { this.legs.push({ t0: t, t1: t + s.wait, d0: s.d, d1: s.d, stop: s }); t += s.wait; const next = marks[(i + 1) % marks.length]; const go = i < marks.length - 1 ? next.d - s.d : Math.ceil(stops[i].at) * this.long + next.d - s.d; const dur = go / speed + r; this.legs.push({ t0: t, t1: t + dur, d0: s.d, go, dur, r }); t += dur }); this.period = t
  }
  // сколько пройдено, как быстро идёт (0..1), где стоит
  read (t) { t = ((t + this.late) % this.period + this.period) % this.period; const l = this.legs.find(l => t < l.t1) || this.legs[this.legs.length - 1]; const u = t - l.t0; if (l.stop) return { d: l.d0, m: 0, stop: l.stop, u, left: l.t1 - t }; const { r, dur, go } = l; const v = this.speed; const x = u < r ? v * u * u / (2 * r) : u > dur - r ? go - v * (dur - u) ** 2 / (2 * r) : v * (u - r / 2); return { d: l.d0 + x, m: Math.min(1, u / r, (dur - u) / r) } }
  at (dist, out) { const n = this.pts.length - 1; const k = ((dist / this.long) % 1 + 1) % 1 * n; const i = Math.floor(k); return out.lerpVectors(this.pts[i], this.pts[Math.min(i + 1, n)], k - i) }
  yaw (dist, ahead = 0.25) { this.at(dist - ahead, a); this.at(dist + ahead, b); return Math.atan2(b.x - a.x, b.z - a.z) }
}
class Walker {
  constructor (body, o, land) { this.land = land; this.way = new Way(o); this.o = o }
  where (t, body) { const s = this.s = this.way.read(t); this.way.at(s.d, c); c.y = this.land.height(c.x, c.z) + 0.005; let yaw = this.way.yaw(s.d); if (s.stop && s.stop.face !== undefined) { const [x, y] = s.stop.face; const to = Math.atan2(x - c.x, -y - c.z); const k = ease(0, 0.9, s.u) * ease(0, 0.9, s.left); yaw += near(yaw, to) * k; this.turning = Math.sin(Math.PI * clamp(k)) } else this.turning = 0; body.place(c, yaw) }
}

// ---------------------------------------------------------------- стоит и точит косу: брусок ходит по лезвию, потом передышка, поднимает голову
class Kosa {
  constructor (body, o, land) { this.at = V(o.at[0], land.height(o.at[0], -o.at[1]) + 0.005, -o.at[1]); this.yaw = o.turn; this.wrist = V(); this.wrist2 = V() }
  where (t, body) { body.place(this.at, this.yaw) }
  pose (t, body, eye) {
    const P = 13.5; const u = t % P; const work = ease(0, 1.0, u) * (1 - ease(8.2, 9.3, u)); const rest = 1 - work; const beat = 1.55; const ph = t * beat; const s = 0.5 + 0.5 * cos(ph * TAU / 2); const over = sin(ph * TAU / 2); const K = body.k
    const br = sin(t * 1.5) * 0.010; const sh = drift(t, 1); const look = toward(body, eye || body.at, see); const face = clamp(look[0], -0.75, 0.75); const seen = Math.abs(look[0]) < 1.5 ? 1 : 0; const hy = mix(-0.20 + 0.10 * (0.5 - s), face * 0.72 * seen + drift(t * 0.8, 4) * 0.10, rest); const hp = mix(0.40, clamp(look[1], -0.25, 0.3) * 0.7 * seen + 0.02, rest)
    body.trunk({ x: 0.018 + 0.014 * sh, y: -0.022 + 0.004 * sin(t * 1.5), pelvis: [0, 0.05, 0.02 * sh], waist: [0.05 * work + 0.01, -0.03, -0.02 * sh], chest: [0.07 * work - br, -0.05 * work + 0.03 * over * work, 0], neck: [0.12 * work, hy * 0.35, 0], head: [hp - 0.12 * work, hy * 0.65, 0.05 * drift(t, 7)] })
    body.gaze = [clamp(mix(-0.10 + 0.12 * (0.5 - s), (look[0] - hy) * 0.6 * seen, rest), -0.24, 0.24), clamp(mix(-0.20, -(look[1] - hp) * 0.5 * seen, rest), -0.2, 0.16)]
    const ft = (s, x, z, yaw) => { const an = body.rest[body.id['foot' + s]]; body.leg(s, a.set(x * K, an.y, z * K + an.z), b.set(s === 'L' ? 0.25 : -0.25, 0, 1), 0, yaw) }; ft('L', 0.165, 0.09, 0.30); ft('R', -0.150, -0.05, -0.34)
    body.prop('prop1', c.set(0.30 * K, 0, 0.40 * K), turn(-0.05, 0.22, 0.075)); const M = q.clone(); const onS = (x, y, z, out) => out.set(x, y, z).applyQuaternion(M).add(c); const along = f.set(0, 1, 0).applyQuaternion(M)
    body.grip('L', onS(0, 1.05, 0, d), along, g.set(-0.25, 0.05, 1), this.wrist); body.arm('L', this.wrist, b.set(0.75, -0.75, -0.25)); body.hand('L', g.set(-0.25, 0.05, 1), along)
    // правая: брусок поперёк лезвия, туда ближней стороной, обратно дальней
    const x = mix(-0.10, -0.50, s); onS(x, 1.262 + 0.03 * sin(clamp(-x / 0.7) * 2.4) + 0.022 * over, -0.045, d); d.y += 0.02; const dir = w.set(0.10, 0.42 + 0.22 * over, 0.86).normalize(); const low = a.set(-0.30 * K, 0.86 * K, 0.17 * K); const at = d.lerp(low, rest); dir.lerp(b.set(0.1, -0.35, 1).normalize(), rest).normalize(); const fingers = g.set(mix(0.95, 0.15, rest), mix(0.15, -0.85, rest), mix(0.25, 0.2, rest)); const grip = this.wrist2; body.grip('R', at, dir, fingers, grip); body.arm('R', grip, b.set(-0.8, -0.55, -0.45)); body.hand('R', g.set(mix(0.95, 0.15, rest), mix(0.15, -0.85, rest), mix(0.25, 0.2, rest)), dir)
    // брусок лежит в кулаке: ставим его по тому, где кисть оказалась на самом деле
    const i = body.id.handR; const hq = body.q[i].clone(); const inHand = V(...handGrip(body, 'R')).applyQuaternion(hq).add(body.p[i]); const tip = V(0, 0, 1).applyQuaternion(hq); body.prop('prop2', inHand, new T.Quaternion().setFromUnitVectors(V(0, 0, 1), tip)); body.skirt(0.7, 0.01 * sh); body.prop('prop3', V(), new T.Quaternion())
  }
}
// где у кисти середина кулака, в покое, относительно запястья
function handGrip (body, s) { const sg = s === 'L' ? 1 : -1; const k = 0.98 * body.k; const A = body.head.arm; const u = V(A[0] * sg, A[1], 0); const v = V().crossVectors(u, V(0, 0, 1)).multiplyScalar(sg); return [u.x * 0.090 * k + v.x * 0.034 * k, u.y * 0.090 * k + v.y * 0.034 * k, 0] }

// ---------------------------------------------------------------- несёт воду на коромысле: идёт ровно, вёдра качаются
class Voda extends Walker {
  constructor (...x) { super(...x); this.wr = V() }
  pose (t, body, eye) {
    const { d: dist, m, stop } = this.s; const T1 = 1.06; const duty = 0.62; const long = this.way.speed * T1 * duty; const ph = dist / (this.way.speed * T1); const step = Math.max(m, this.turning * 0.35); const G = gait(body, m ? ph : ph + this.turning * 0.5, step, { long: long * (m ? 1 : 0.3), duty, lift: 0.075, bob: 0.011, sway: 0.018, hipY: 0.09, low: 0.018 }); const K = body.k
    let hy = 0.12 * drift(t, 2); let hp = 0.03; let gx = 0; if (stop) { const k = ease(0.6, 1.5, this.s.u) * ease(0.2, 1.0, this.s.left); const to = stop.look ? toward(body, V(stop.look[0], body.at.y + body.head.hc[1] + 0.08, -stop.look[1]), see) : eye ? toward(body, eye, see) : [0, 0]; hy = mix(hy, clamp(to[0], -0.9, 0.9) * 0.8, k); hp = mix(hp, clamp(to[1], -0.3, 0.3) * 0.7, k); gx = clamp((to[0] - hy) * 0.5, -0.22, 0.22) * k }
    const tr = G.trunk; tr.chest = [tr.chest[0] - 0.03 - 0.008 * sin(t * 1.6), tr.chest[1] * 0.45, 0]; tr.y += 0.003 * sin(t * 1.6); tr.neck = [0.07, hy * 0.4 - tr.chest[1] * 0.4, 0]; tr.head = [hp - 0.02, hy * 0.6 - tr.chest[1] * 0.4, 0.04 * drift(t, 5)]; body.trunk(tr); G.legs(); body.gaze = [gx, 0]; const i = body.id.chest; const cq = body.q[i]; const nb = body.rest[body.id.neck]
    const hub = c.copy(nb).add(V(0, 0.012, -0.035)).sub(body.rest[i]).applyQuaternion(cq).add(body.p[i]).clone(); const yq = cq.clone().multiply(turn(0.03, 0, 0.012 * sin(ph * TAU) * m)); body.prop('prop1', hub, yq.clone()); for (const [n, x, s] of [['prop2', 0.735, 1], ['prop3', -0.735, -1]]) { const end = d.set(x, -0.036, 0.03).applyQuaternion(yq).add(hub); const l = 0.075 * sin(ph * TAU * 2 + 0.9 + s * 0.3) * m + 0.02 * sin(t * 2.6 + s) * (1 - m * 0.6); body.prop(n, end, turn(l, 0.2 * s, 0.03 * sin(ph * TAU + s) * m + 0.012 * sin(t * 2.1 + s * 2))) }
    // правая рука придерживает коромысло, левая на поясе
    const stick = f.set(-1, 0.10, 0).applyQuaternion(yq); const up = V(0.05, 0.92, -0.34); const hold = V(-0.335 * K, 0.026, -0.022).applyQuaternion(yq).add(hub); body.grip('R', hold, stick, up.clone(), this.wr); body.arm('R', this.wr, b.set(-0.55, -0.85, 0.15)); body.hand('R', up, stick)
    const wa = body.p[body.id.waist]; const hip = V(0.178 * K, 0.00, -0.012).applyQuaternion(body.q[body.id.waist]).add(wa); body.arm('L', hip, b.set(1, -0.05, -0.55)); body.hand('L', g.set(-0.62, -0.42, 0.66), f.set(0.15, 0.85, 0.50)); body.skirt(0.74, 0.03 * sin(ph * TAU * 2) * m, 0.03 * sin(ph * TAU) * m)
  }
}

// ---------------------------------------------------------------- бегает кругами с хворостиной, останавливается отдышаться и поглазеть
class Beg extends Walker {
  constructor (...x) { super(...x); this.wr = V() }
  pose (t, body, eye) {
    const { d: dist, m, stop } = this.s; const T1 = 0.60; const duty = 0.40; const long = this.way.speed * T1 * duty; const ph = dist / (this.way.speed * T1); const K = body.k; const G = gait(body, ph, Math.max(m, this.turning * 0.3), { long, duty, lift: 0.17, bob: -0.030, sway: 0.010, lean: 0.20 * m, low: 0.018 + 0.012 * m, hipY: 0.16 }); const puff = (1 - m) * sin(t * 4.6)
    let hy = 0.15 * drift(t * 1.5, 3); let hp = -0.12 * m; let gx = 0; let gy = 0; if (stop) { const k = ease(0.3, 0.9, this.s.u) * ease(0.1, 0.6, this.s.left); const to = stop.look ? toward(body, V(stop.look[0], body.at.y + 1.55, -stop.look[1]), see) : toward(body, eye || body.at, see); hy = mix(hy, clamp(to[0], -0.95, 0.95) * 0.85, k); hp = mix(hp, clamp(to[1], -0.5, 0.35) * 0.75, k); gx = clamp((to[0] - hy) * 0.6, -0.24, 0.24) * k; gy = clamp(-(to[1] - hp) * 0.5, -0.12, 0.16) * k }
    const tr = G.trunk; tr.y += 0.004 * puff; tr.chest[0] -= 0.02 * puff; tr.neck = [-0.05 * m, hy * 0.4, 0]; tr.head = [hp, hy * 0.6, 0.07 * drift(t, 8)]; body.trunk(tr); G.legs(); body.gaze = [gx, gy]; const i = body.id.chest; const cq = body.q[i]; const J = body.rest; const pt = (x, y, z, out) => out.set(x, y, z).sub(J[i]).applyQuaternion(cq).add(body.p[i])
    // руки: в беге ходят навстречу ногам, на месте опущены. В правой хворостина
    const sw = sin(ph * TAU + 0.5); const sy = J[body.id.armL].y; for (const s of 'LR') { const sg = s === 'L' ? 1 : -1; const z = -sg * sw; const run = pt(sg * 0.155, sy - 0.245 + 0.075 * z, 0.05 + 0.15 * z, V()); const calm = pt(sg * (0.165 + 0.004 * puff), sy - 0.335, 0.055, V()); const at = calm.lerp(run, m); body.arm(s, at, b.set(sg * 0.35, -0.35, -1)); if (s === 'R') { const u = V(0.05, -0.5 + 0.35 * m, 0.55 + 0.4 * m); const st = V(-0.10, mix(-0.58, 0.62, m), mix(0.9, 0.55, m)); st.addScaledVector(V(0, 1, 0), 0.10 * sin(ph * TAU * 2) * m); body.hand('R', u, st) } }
    const h = body.id.handR; const hq = body.q[h].clone(); body.prop('prop1', V(...handGrip(body, 'R')).applyQuaternion(hq).add(body.p[h]), hq.clone().multiply(q.identity())); body.skirt(0.72, 0.10 * m + 0.05 * sin(ph * TAU * 2) * m); for (const n of ['prop2', 'prop3']) body.prop(n, V(), new T.Quaternion())
  }
}

export const ACTS = { kosa: Kosa, voda: Voda, beg: Beg }

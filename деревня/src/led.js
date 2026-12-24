// Люди, которых ведёт рассказ: стоят, оборачиваются, идут гурьбой по тропе и собираются у места. Обычные жители живут по часам (crowd.js), а эти ждут, что решит зритель.
// Тело, шаг и позы те же, из ../персонажи. В списке жителей у них стоит led: true, до начала рассказа их не видно (gone).
import { T, smooth } from './core.js'

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z); const near = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); const turn = (x, n) => ((x % 1) + 1) % 1 * n
const PACE = 1.15; const GATHER = 7; const PART = 6      // шаг, м/с; за сколько метров собираются в гурьбу и за сколько перед концом расходятся по местам
const LIFT = 0.045
// как несут: поднятым перед собой или на плече. hold: движение, в котором с этим стоят
export const GRIPS = { high: { walk: 'fakel', hold: 'zhdet_fakel' }, back: { walk: 'meshok', hold: null } }
/** куда смотреть из одной точки карты на другую, градусы от севера по часовой */
export const azimuth = ([x0, y0], [x1, y1]) => Math.atan2(x1 - x0, y1 - y0) * 180 / Math.PI
const face = az => Math.PI - az * Math.PI / 180

// открытая плавная тропа по точкам карты. До начала и после конца продолжается прямо
export class Track {
  constructor (points) { const c = new T.CatmullRomCurve3(points.map(([x, y]) => V(x, 0, -y)), false, 'centripetal'); this.n = 240; this.pts = c.getSpacedPoints(this.n); this.long = c.getLength(); this.head = this.pts[1].clone().sub(this.pts[0]).normalize(); this.tail = this.pts[this.n].clone().sub(this.pts[this.n - 1]).normalize() }
  at (d, out) { if (d <= 0) return out.copy(this.pts[0]).addScaledVector(this.head, d); if (d >= this.long) return out.copy(this.pts[this.n]).addScaledVector(this.tail, d - this.long); const k = d / this.long * this.n; const i = Math.min(Math.floor(k), this.n - 1); return out.lerpVectors(this.pts[i], this.pts[i + 1], k - i) }
  // то же место, но на off метров правее по ходу
  side (d, off, out) { const a = this.at(d - 0.4, p1); const b = this.at(d + 0.4, p2); const x = b.x - a.x; const z = b.z - a.z; const l = Math.hypot(x, z) || 1; return this.at(d, out).add(p3.set(-z / l * off, 0, x / l * off)) }
}
const p1 = V(); const p2 = V(); const p3 = V(); const p4 = V(); const p5 = V(); const was = V()
const HURRY = 1.1                                     // отстал на повороте: догоняет чуть быстрее, но не бегом

export class Led {
  constructor (folk) { this.folk = folk; this.land = folk.land; this.men = folk.men.filter(m => m.led); for (const m of this.men) { m.rest = m.head.acts.stoit; m.pos = V(); m.face = 0; m.way_ = 0; m.lift = 0; m.arms = 0; m.gone = true } }
  /** поставить: at место карты, az куда смотрит, walk каким движением пойдёт, stand как стоит, lift на сколько выше земли (крыльцо) */
  put (m, { at: [x, y], az, walk = 'tolpa', stand = 'stoit', lift = 0 }) { m.act = this.folk.walk(m, walk); m.rest = m.head.acts[stand] || m.head.acts.stoit; m.pos.set(x, 0, -y); m.face = face(az); m.task = m.turn = m.grip = null; m.go = 0; m.arms = 0; m.lift = lift; m.gone = false }
  /** повернуться; оборачиваются не все разом, поэтому wait у каждого свой */
  look (m, az, wait = 0) { m.turn = { to: face(az), wait } }
  /** идти по тропе: back на сколько метров позади первого, off на сколько правее, home и az где и как встать в конце, wait через сколько секунд тронуться */
  send (m, { track, back = 0, off = 0, home, az, wait = 0, v = PACE }) { m.turn = null; m.task = { track, back, off, drift: m.row * 2.4, home: home && V(home[0], 0, -home[1]), az, wait, v, start: m.pos.clone(), met: false, s: 0, now: 0, end: track.long + back } }
  /** переставить вперёд тех, кого зритель сейчас не видит: первому остаётся пройти rest метров */
  skip (rest) { for (const m of this.men) { const q = m.task; const s = q ? q.track.long - rest : 0; if (!q || q.s >= s) continue; q.s = s; q.wait = 0; q.now = 1; q.met = true; this.spot(q, m.pos); q.track.side(s - q.back + 0.5, q.off, p4); m.face = Math.atan2(p4.x - m.pos.x, p4.z - m.pos.z); m.go = 1 } }
  // где человек, когда первый прошёл s метров: сначала сходит со своего места в строй, в пути чуть гуляет вокруг него (loose), под конец расходится по местам
  spot (q, out) {
    const loose = smooth(0, GATHER, q.s) * (1 - smooth(q.track.long - 2 * PART, q.track.long - PART, q.s)); const d = q.s - q.back + 0.28 * loose * Math.sin(q.s / 4.3 + q.drift)
    q.track.side(Math.min(d, q.track.long), q.off + 0.16 * loose * Math.sin(q.s / 5.7 + q.drift * 1.7), out); if (!q.met) { const k = 1 - smooth(0, GATHER, q.s); if (k > 0) { q.track.side(-q.back, q.off, p5); out.addScaledVector(p4.copy(q.start).sub(p5), k) } }
    if (q.home) { const k = smooth(q.track.long - PART, q.track.long, d); if (k > 0) out.lerp(q.home, k) } return out
  }
  // продвинуть на шаг. Меряем по земле, а не по тропе: на повороте, при сборе и у самого места человек идёт не быстрее своего шага, просто дольше
  move (m, q, dt) {
    const from = q.s; const left = q.end - from; let lead = from; for (const o of this.men) if (o.task?.track === q.track && o.task.s > lead) lead = o.task.s
    const v = q.v * q.now * (lead - from > 0.05 && from - q.back < q.track.long - PART ? HURRY : 1); let ds = v * Math.min(1, 0.25 + left / 1.6) * dt; was.copy(m.pos)
    for (let i = 0; i < 4; i++) { q.s = Math.min(q.end, from + ds); this.spot(q, m.pos); const far = m.pos.distanceTo(was); if (far <= v * dt * 1.01) break; ds *= v * dt / far }
  }
  get walking () { return this.men.some(m => m.task) }
  step (dt) {
    for (const m of this.men) {
      if (m.gone) continue; const q = m.task; let want = null; let moved = 0
      if (q) {
        if (q.wait > 0) q.wait -= dt; else {
          q.now = Math.min(1, q.now + dt / 0.9); this.move(m, q, dt); const dx = m.pos.x - was.x; const dz = m.pos.z - was.z; moved = Math.hypot(dx, dz)
          if (moved > 0.12 * dt) want = Math.atan2(dx, dz); if (q.end - q.s < 0.02) { m.task = null; if (q.az !== undefined) this.look(m, q.az) }
        }
      }
      m.way_ += moved; m.go += ((moved / Math.max(dt, 1e-4) > 0.25 ? 1 : 0) - m.go) * (1 - Math.exp(-dt * 7))
      if (m.turn && want === null) { if ((m.turn.wait -= dt) <= 0) { const d = near(m.face, m.turn.to); m.face += Math.sign(d) * Math.min(Math.abs(d), dt * 2.6); if (Math.abs(d) < 0.01) m.turn = null } } else if (want !== null) m.face += near(m.face, want) * (1 - Math.exp(-dt * 6))
    }
  }
  // crowd.js зовёт это вместо обычного расписания. arms: насколько поднята ноша, от 0 до 1
  where (m, t) {
    const A = m.head.acts; m.at.set(m.pos.x, this.land.height(m.pos.x, m.pos.z) + LIFT + m.lift - (m.down || 0), m.pos.z); m.yaw = m.face; const go = smooth(0.05, 0.95, m.go); const g = m.grip
    if (g) { const hold = A[g.hold || g.walk]; if (m.arms < 1) { m.act = hold; m.rest = A.stoit; m.mix = 1 - smooth(0, 1, m.arms) } else { m.act = A[g.walk]; m.rest = hold; m.mix = g.hold ? 1 - go : 0 } } else m.mix = 1 - go
    const at = a => turn(a.speed > 0 ? m.way_ / (a.speed * a.time * m.tall) + m.row * 0.37 : (t + m.late) / a.time, a.frames); m.ph = at(m.act); m.ph2 = at(m.rest); return m
  }
}

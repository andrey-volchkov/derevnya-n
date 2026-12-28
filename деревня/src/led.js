// Люди рассказа: стоят, оборачиваются, держат сноп. Обычные жители живут по часам (crowd.js), а эти ждут, что решит зритель. Ходить они не умеют нарочно: ходьбу из показа Андрей убрал 24 декабря 2026
// Тело, шаг и позы те же, из ../персонажи. В списке жителей у них стоит led: true, до начала рассказа их не видно (gone).
import { T, smooth } from './core.js'
import { own } from '../../персонажи/src/lyudi.js'

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z); const near = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); const turn = (x, n) => ((x % 1) + 1) % 1 * n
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
}

export class Led {
  constructor (folk) { this.lag = 0; this.still = false; this.folk = folk; this.land = folk.land; this.men = folk.men.filter(m => m.led); for (const m of this.men) { m.rest = m.head.acts.stoit; m.pos = V(); m.face = 0; m.lift = m.arms = m.go = 0; m.gone = true } }
  /** поставить: at место карты, az куда смотрит, walk и stand как стоит, lift на сколько выше земли (крыльцо) */
  put (m, { at: [x, y], az, walk = 'tolpa', stand = 'stoit', lift = 0 }) { m.act = this.folk.walk(m, walk); m.rest = m.head.acts[stand] || m.head.acts.stoit; m.pos.set(x, 0, -y); m.face = face(az); m.turn = m.grip = null; m.go = m.arms = 0; m.lift = lift; m.gone = false }
  /** повернуться; оборачиваются не все разом, поэтому wait у каждого свой */
  look (m, az, wait = 0) { m.turn = { to: face(az), wait } }
  // go: от 1 до 0, пока одна поза сменяется другой (kolodec.js, change)
  // still: все замерли, как на картине (stranica.js), а потом продолжают с того же места
  step (dt) {
    if (this.still) this.lag += dt; for (const m of this.men) { m.go *= Math.exp(-dt * 7); if (m.gone || !m.turn || (m.turn.wait -= dt) > 0) continue; const d = near(m.face, m.turn.to); m.face += Math.sign(d) * Math.min(Math.abs(d), dt * 2.6); if (Math.abs(d) < 0.01) m.turn = null }
  }
  // crowd.js зовёт это вместо обычного расписания. arms: насколько поднята ноша, от 0 до 1
  where (m, t) {
    const A = m.head.acts; m.at.set(m.pos.x, this.land.height(m.pos.x, m.pos.z) + LIFT + m.lift - (m.down || 0), m.pos.z); m.yaw = m.face; const g = m.grip
    if (g) { const hold = A[g.hold || g.walk]; if (m.arms < 1) { m.act = hold; m.rest = A.stoit; m.mix = 1 - smooth(0, 1, m.arms) } else { m.act = A[g.walk]; m.rest = hold; m.mix = g.hold ? 1 : 0 } } else m.mix = 1 - smooth(0.05, 0.95, m.go)
    const at = a => turn(a.speed > 0 ? m.row * 0.37 + (m.trod || 0) / (a.speed * a.time * m.tall) : (t - this.lag + m.late) * own(m, a) / a.time, a.frames); m.ph = at(m.act); m.ph2 = at(m.rest); return m
  }
}

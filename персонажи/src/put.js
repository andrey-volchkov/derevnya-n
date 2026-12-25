// Тропы: по кругу без остановок, с остановками и толпой. Место, шаг и остановка считаются прямо из времени, поэтому ступни не скользят, и любой миг можно показать сразу.
import { T } from '../../деревня/src/core.js'

const V = (...a) => new T.Vector3(...a); const a1 = V(); const a2 = V(); const cut = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const SLOW = 0.95; const known = new Map() // за сколько секунд останавливается и трогается

// замкнутая плавная линия
export class Way {
  static of (points) { const key = JSON.stringify(points); if (!known.has(key)) known.set(key, new Way(points)); return known.get(key) }
  constructor (points) { const curve = new T.CatmullRomCurve3(points.map(([x, y]) => V(x, 0, -y)), true, 'centripetal'); this.n = 480; this.pts = curve.getSpacedPoints(this.n); this.long = curve.getLength() }
  at (d, out) { const k = ((d / this.long) % 1 + 1) % 1 * this.n; const i = Math.floor(k); return out.lerpVectors(this.pts[i], this.pts[(i + 1) % (this.n + 1)], k - i) }
  yaw (d, e = 0.3) { this.at(d - e, a1); this.at(d + e, a2); return Math.atan2(a2.x - a1.x, a2.z - a1.z) }
  /** какое место тропы ближе всего к точке карты, метры от начала */
  near ([x, y]) { let best = 1e9; let at = 0; this.pts.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z + y); if (d < best) { best = d; at = i } }); return at / this.n * this.long }
  /** сколько проходит тот, кто идёт на off метров левее: на повороте внутренний шагает короче */
  beside (off) { const out = new Float32Array(this.n + 1); const p = V(); const q = V(); const on = (i, o) => { const d = i / this.n * this.long; const a = this.yaw(d); return this.at(d, o).add(a1.set(Math.cos(a) * off, 0, -Math.sin(a) * off)) }; on(0, p); for (let i = 1; i <= this.n; i++) { on(i, q); out[i] = out[i - 1] + q.distanceTo(p); p.copy(q) } return out }
}

/** как человек идёт по тропе: along(d) место на тропе, когда пройдено d; steps(q) сколько он прошагал до места q */
export function gait (m) {
  const start = () => m.start || 0; m.along = m.flock ? d => d + start() - m.back - 0.22 * Math.sin(d / 3.1 + m.row * 2.4) : d => d + start()
  if (!m.own) { m.steps = q => q - start(); return } const beat = m.beat || 0; const { long, n } = m.way; const own = m.own; m.steps = q => { const lap = Math.floor(q / long); const k = (q / long - lap) * n; const i = Math.min(n - 1, Math.floor(k)); return beat + lap * own[n] + own[i] + (own[i + 1] - own[i]) * (k - i) }
}

/** остановки: где, сколько стоять. Встаёт только тогда, когда ноги рядом, для этого сдвигает место на полшага */
export function timing (m, info) {
  const long = m.way.long; const s0 = m.start || 0; const list = m.stops.map(q => ({ s: ((m.way.near(q.at) - s0) % long + long) % long, wait: Math.max(2, q.wait ?? 6) })).sort((a, b) => a.s - b.s); let sum = 0; for (const q of list) { q.before = sum; sum += q.wait + SLOW }
  const least = m.speed * SLOW + 1.5; list.forEach((q, i) => { const next = i + 1 < list.length ? list[i + 1].s : list[0].s + long; if (next - q.s < least) throw new Error(`${m.who}: остановки ближе ${least.toFixed(1)} м друг к другу`) })
  const { row, frames } = m.act; const w = info.bones.length * 12; const put = k => (f, n) => { const b = info.bones.indexOf(n); const j = m.head.joints[b]; const o = (row + f % frames) * w + b * 12 + k * 4; const M = info.move; return M[o] * j[0] + M[o + 1] * j[1] + M[o + 2] * j[2] + M[o + 3] }; const foot = put(2); const height = put(1)
  const even = []; for (let f = 0; f < frames; f++) { const a = foot(f, 'foot_l') - foot(f, 'foot_r'); const b = foot(f + 1, 'foot_l') - foot(f + 1, 'foot_r'); if (a * b <= 0 && a !== b) even.push([(f + a / (a - b)) / frames, height(f, 'ball_l') < height(f, 'ball_r') ? 'ball_l' : 'ball_r']) }
  return { list, long, pause: sum, even }
}
function snap (m, d) { const stride = m.act.speed * m.act.time * m.tall; const x = m.steps(m.along(d)) / stride; const now = x - Math.floor(x); let best = 9; for (const [e, foot] of m.stops.even) for (const k of [-1, 0, 1]) if (Math.abs(e + k - now) < Math.abs(best)) { best = e + k - now; m.plant = foot } return d + best * stride }

/** сколько пройдено к секунде time. Заодно ставит m.go (1 идёт, 0 стоит), m.mix (сколько в позе от стоящего) и m.plant (на какой ноге встал) */
export function ride (m, time) {
  const { list, long, pause } = m.stops; const v = m.speed; const n = list.length; let j = (Math.floor(time / (long / v + pause)) + 2) * n; let S = 0; let u = -1; let wait = 0
  while (u < 0) { j--; const lap = Math.floor(j / n); const q = list[j - lap * n]; S = snap(m, lap * long + q.s); wait = q.wait; u = time - (S / v - SLOW / 2 + lap * pause + q.before) }
  const end = SLOW + wait; m.mix = cut(u, SLOW * 0.5, SLOW * 1.35) * (1 - cut(u, end - 0.35, end + SLOW * 0.55))
  if (u < SLOW) { m.go = 1 - u / SLOW; return S - v * SLOW / 2 + v * (u - u * u / (2 * SLOW)) } if (u < end) { m.go = 0; return S }
  const x = u - end; if (x < SLOW) { m.go = x / SLOW; return S + v * x * x / (2 * SLOW) } m.go = 1; return S + v * SLOW / 2 + v * (x - SLOW)
}

/**
 * Толпа: все идут по одной тропе с одной скоростью, но вразнобой. Отдаёт готовые строки для списка жителей.
 * people: кто идёт, по порядку от первых к последним, [{ who, act, look, tall, ... }], act по умолчанию tolpa; wide: ширина толпы, gap: сколько места на человека, v: скорость, м/с, stops: где вся толпа постоит
 */
export function crowd (way, people, { wide = 2.2, gap = 1.1, v = 1.15, late = 0, stops, seed = 1 } = {}) {
  let s = seed * 7919 % 2147483647 || 1; const r = () => (s = s * 48271 % 2147483647) / 2147483647; const row = Math.max(1, Math.floor(wide / gap) + 1); const out = []
  for (let i = 0, k = 0; i < people.length; k++) { const n = Math.min(row - k % 2, people.length - i) || 1; for (let j = 0; j < n && i < people.length; j++, i++) out.push({ act: 'tolpa', ...people[i], way, stops, v, late, flock: true, beat: r() * 1.45, off: (n > 1 ? j - (n - 1) / 2 : (r() - 0.5) * wide / gap * 0.6) * gap + (r() - 0.5) * 0.2, back: k * gap * 1.45 + (r() - 0.5) * 0.26 }) } return out
}

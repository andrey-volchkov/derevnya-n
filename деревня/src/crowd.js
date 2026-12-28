// Жители на одной тропе расходятся: каждый чуть отступает в ту сторону, где другого нет, и потом возвращается на свой путь.
// Сами люди и движения в ../../персонажи/src/lyudi.js, там каждый идёт по своей тропе и других не видит.
import { Folk } from '../../персонажи/src/lyudi.js'
import { V } from './core.js'

const SOUTH = { to: 1 }; const a1 = V(0, 0, 0); const a2 = V(0, 0, 0)
const SEE = 4.4; const NOW = 2.4; const STEP = 0.42; const MOST = 0.6 // с какого расстояния замечают друг друга, с какого уже не передумывают, насколько отступают вдвоём и самое большее, метры
const RUN = 1.3      // записанный бег медленный, полтора шага в секунду: ускоряем, иначе бегут как в замедленной съёмке
export class Crowd extends Folk {
  constructor (pk, picture, land, list, teams = null, field = null) { const carts = [teams, field].filter(Boolean); super(pk, picture, land, [...list, ...carts.flatMap(q => q.crew())]); this.teams = teams; this.carts = carts; for (const q of carts) { q.shadow(this); this.meshes.push(...q.meshes) } this.met = new Map(); this.clock = null; this.free = this.men.filter(m => m.way && m.act.speed > 0.5 && !m.ride && !m.flock && !m.led && !m.tale && !m.party); for (const m of this.men) { if (m.act === m.head.acts.bezhit && !m.v) m.speed *= RUN; m.side = 0; m.aim = 0; m.slip = 0; m.push = 0 } }
  // при возе: сидит на передке или идёт рядом с лошадью. Место берёт у воза, шаг считает от пройденного возом пути
  aboard (m) { const { team: o, spot, sits, lies } = m.ride; const a = m.act; this.teams.point(o, ...spot, m.at); m.yaw = Math.atan2(o.cos, -o.sin); if (lies) { m.lean ??= [0, 0]; m.lean[0] = o.tilt; m.lean[1] = o.roll } else if (sits) m.at.y -= m.act === m.head.acts.sneg ? 0 : 0.45; else { m.at.y = this.land.height(m.at.x, m.at.z) + 0.045; m.ph = ((o.way / (a.speed * m.tall) / a.time + m.late) % 1 + 1) % 1 * a.frames } return m }
  // в партии пленных: место на большой дороге у каждого своё, сколько метров позади головы и сколько правее середины. У края куска, где дорога уже в дымке, человека не видно
  trudge (m, t) {
    const q = this.teams; const a = m.act; const [back, side] = m.party; const s = q.party(t, back); const w = side + 0.14 * Math.sin(s / 4.3 + m.row * 1.9); q.along(SOUTH, s - 0.5, w, a1); q.along(SOUTH, s + 0.5, w, a2); m.at.copy(a1).add(a2).multiplyScalar(0.5); m.at.y = this.land.height(m.at.x, m.at.z) + 0.045
    m.yaw = Math.atan2(a2.x - a1.x, a2.z - a1.z); m.go = 1; m.mix = 0; m.ph = ((s / (a.speed * a.time * m.tall) + m.row * 0.37) % 1 + 1) % 1 * a.frames; m.away = !q.inside(s); return m
  }
  where (m, t) {
    if (m.party && this.teams) return this.trudge(m, t)
    if (m.led && this.led) return this.led.where(m, t); if (m.tale) return this.tale ? this.tale.man(m, t) : m; super.where(m, t); if (m.ride) return this.aboard(m); if (!m.side && !m.slip) return m
    m.at.x -= Math.cos(m.yaw) * m.side; m.at.z += Math.sin(m.yaw) * m.side; m.at.y += this.land.height(m.at.x, m.at.z) - this.land.height(m.at.x + Math.cos(m.yaw) * m.side, m.at.z - Math.sin(m.yaw) * m.side); m.yaw -= Math.atan2(m.slip, m.speed) * m.go; return m
  }
  part (t) {
    const L = this.free; const dt = this.clock === null ? 9 : t - this.clock; this.clock = t; const jump = dt < 0 || dt > 0.5; if (jump) this.met.clear()
    for (const m of L) { super.where(m, t); m.push = 0 } const all = this.all ||= [...L, ...this.men.filter(m => m.tale)]; for (let i = L.length; i < all.length; i++) this.where(all[i], t)      // кто бежит от гуся, не сворачивает: сторонятся остальные
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = L[i]; const b = all[j]; const x = b.at.x - a.at.x; const z = b.at.z - a.at.z; const d = Math.hypot(x, z); const key = i * 64 + j; if (d > SEE) { this.met.delete(key); continue }
      // навстречу и попутно: справа ли другой, оба решают одинаково. Наперерез: где другой окажется, когда они сойдутся ближе всего
      const same = Math.cos(a.yaw - b.yaw); const kind = same < -0.6 ? 1 : same > 0.6 ? -1 : 0; let q = this.met.get(key)
      if (!q || q.kind !== kind || d > NOW) {
        if (kind) { const to = -x * Math.cos(a.yaw) + z * Math.sin(a.yaw) + kind * (x * Math.cos(b.yaw) - z * Math.sin(b.yaw)) > 0 ? -1 : 1; q = { kind, a: to, b: to * kind } } else {
          const va = a.act.speed * a.tall; const vb = b.act.speed * b.tall; const vx = Math.sin(b.yaw) * vb - Math.sin(a.yaw) * va; const vz = Math.cos(b.yaw) * vb - Math.cos(a.yaw) * va; const when = Math.max(0, Math.min(3, -(x * vx + z * vz) / Math.max(0.01, vx * vx + vz * vz))); const mx = x + vx * when; const mz = z + vz * when
          q = { kind, a: -mx * Math.cos(a.yaw) + mz * Math.sin(a.yaw) > 0 ? -1 : 1, b: -mx * Math.cos(b.yaw) + mz * Math.sin(b.yaw) > 0 ? 1 : -1 } }
        this.met.set(key, q)
      }
      const k = Math.min(1, (SEE - d) / (SEE - 1.5)); const p = k * k * (3 - 2 * k) * STEP; if (j < L.length) { a.push += p * q.a; b.push += p * q.b } else a.push += 1.6 * p * q.a
    }
    for (const m of L) { const to = Math.max(-MOST, Math.min(MOST, m.push)); if (jump) { m.side = m.aim = to; m.slip = 0; continue } for (let left = dt * m.go; left > 1e-6; left -= 0.02) { const h = Math.min(left, 0.02); m.aim += (to - m.aim) * 6 * h; m.slip += (16 * (m.aim - m.side) - 8 * m.slip) * h; m.side += m.slip * h } }      // aim: решил отступить, но не рывком, иначе тело за один кадр дёргается вбок
  }
  update (t, ...a) {
    for (const q of this.carts) q.update(t, ...a); this.tale?.step?.(t); this.part(t); super.update(t, ...a)
    if (this.carts.length) { const c = this.caps.image; for (const m of this.men) if (m.ride && (m.ride.sits || !m.ride.team.show)) c.data[m.row * c.width * 4 + 12] = 0 }      // тень седока рисует сам воз
    for (const m of this.men) if (m.gone || m.away || m.off) { m.seen = false; this.caps.image.data[m.row * this.caps.image.width * 4 + 12] = 0 }
  }
  pick (near = this.near) { for (const m of this.men) if (m.ride && !m.ride.team.show) m.seen = false; const n = super.pick(near); for (const q of this.carts) q.pick(near); return n }
}

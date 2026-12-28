// «Сорок дворов»: тот же двор ещё 39 раз, все видны с точки «Дорога». Проверка самого тяжёлого случая, а не план деревни.
import { ZONE, BALD } from './land.js'

export const MEADOW = { x: 26, z: -118, r: 212 }      // здесь поля на время проверки становятся выгоном
const EYE = [18.5, -32, 13.2]; const AIM = Math.atan2(4.94 - 18.5, -2.92 + 32); const MID = [-3, 6]

const mine = r => {
  if (/^(izba|barn)\d/.test(r.m) || ['church', 'mill', 'suslon', 'cross'].includes(r.m) || r.m.startsWith('willow') || r.m.startsWith('birch')) return false
  if (r.m === 'fence') return r.own === 1; return Math.abs(r.x - MID[0]) < 21 && Math.abs(r.y - MID[1]) < 17
}

// места: веером от зрителя, ближние раньше дальних, только те, что не спрятаны за холмом
function places (land, n) {
  let s = 41; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }; const H = (x, y) => land.height(x, -y); const out = []; const e = H(EYE[0], EYE[1]); const eye = Math.max(EYE[2], e + 1)
  for (let step = 30; step >= 24 && out.length < n; step -= 2) {
    out.length = 0
    for (let d = 60; d < 330 && out.length < n; d += step * 0.86) for (let a = -0.53 + rnd() * step / d; a < 0.53 && out.length < n; a += step / d) {
      const x = EYE[0] + d * Math.sin(AIM + a) + (rnd() - 0.5) * 5; const y = EYE[1] + d * Math.cos(AIM + a) + (rnd() - 0.5) * 5
      if (Math.hypot(x - MID[0], y - MID[1]) < 34 || Math.hypot(x + 24, y - 101) < 30 || Math.hypot(x + 66, y - 84) < 14 || Math.hypot(x + 88, y - 108) < 14 || Math.hypot(x - 14, y - 1) < 20) continue
      const h = H(x, y); let seen = true; for (let k = 0.15; k < 0.95 && seen; k += 0.03) { const lx = EYE[0] + (x - EYE[0]) * k; const ly = EYE[1] + (y - EYE[1]) * k; seen = eye + (h + 5 - eye) * k > H(lx, ly) + 0.3 }
      if (seen) out.push([x, y, rnd() * Math.PI * 2])
    }
  }
  return out
}

export function fortyRows (land, rows) {
  rows.filter(r => /^izba\d/.test(r.m) && Math.hypot(r.x, r.y - 8) < 56).slice(0, 6).forEach((r, i) => BALD.value[i].set(r.x, -r.y, 9.5))
  const src = rows.filter(mine); const H = (x, y) => land.height(x, -y); const out = []
  const P = places(land, 39); P.forEach(([px, py, a], i) => {
    const c = Math.cos(a); const s = Math.sin(a); const turn = (x, y) => [px + (x - MID[0]) * c - (y - MID[1]) * s, py + (x - MID[0]) * s + (y - MID[1]) * c]
    for (const r of src) {
      const [x, y] = turn(r.x, r.y); const q = { ...r, x, y, z: H(x, y) + r.z - H(r.x, r.y), rz: (r.rz || 0) + a }
      if (r.m === 'fence') { const l = 1.98 * (r.sx || 1); q.ry = -Math.atan2(H(x + l * Math.cos(q.rz), y + l * Math.sin(q.rz)) - H(x, y), l) } if (r.m === 'oak2') { q.m = i % 2 ? 'willow3' : 'willow4'; q.sc = 1.3 }
      out.push(q)
    }
  }); out.count = P.length; return out
}

export const meadow = on => { const m = MEADOW; ZONE.value.set(m.x, m.z, m.r, on ? 1 : 0) }

// Пробы вида. «vid=zelen»: деревья между избами, холодные тени, тихая вода. «vid=bereg»: то же и камера у самой воды.
import { Dabs, V, lin, rng } from './core.js'
import { setMat } from './strokes.js'

// откуда смотрим: у самой воды, глаза на высоте человека; солнце слева, церковь справа от середины
export const BEREG = { name: 'Пруд', at: [16, -119], h: 1.5, to: [-42, 0], rise: 6.5 }
// камыш у ног: [x, y, сколько стеблей, разброс]
const REEDS = [[11.1, -115.9, 170, 1.0], [8.8, -113.6, 130, 1.4], [13.2, -113.4, 60, 0.9]]
export function bereg (land) {
  const r = rng(77); const d = new Dabs(); const tone = ['#1f2c22', '#2c3a26', '#3f4a2a', '#5a5a30'].map(lin); const cat = lin('#160d09')
  for (const [cx, cy, n, s] of REEDS) for (let i = 0; i < n; i++) {
    const a = r() * 6.28; const q = Math.sqrt(r()) * s; const x = cx + Math.cos(a) * q; const z = -(cy + Math.sin(a) * q * 0.7); const y = Math.max(land.height(x, z), land.water - 0.1); const h = 1.1 + 1.2 * r(); const lx = (r() - 0.35) * 0.5; const lz = (r() - 0.5) * 0.4; const c = tone[Math.floor(r() * 4)]
    // лист из трёх мазков, к концу клонится
    let p = [x, y, z]; for (let k = 0; k < 3; k++) { const b = 0.15 + k * 0.5; const X = V(lx * b * 2, 1 - 0.18 * k, lz * b * 2).normalize(); const l = h * 0.36; d.add(p[0] + X.x * l * 0.5, p[1] + X.y * l * 0.5, p[2] + X.z * l * 0.5, X.x, X.y, X.z, 0.2, 0.5, 0.8, l * 0.62, 0.017 * (1 - 0.25 * k), c, r(), 0.5 + 0.2 * k); p = [p[0] + X.x * l, p[1] + X.y * l, p[2] + X.z * l] }
    if (r() < 0.07) { const t = h * 0.95; for (let k = 0; k < 4; k++) d.add(x, y + t * (0.125 + k * 0.25), z, 0.02, 1, 0, 0.2, 0.5, 0.8, t * 0.16, 0.014, tone[1], r(), 0.6); d.add(x + 0.02, y + t + 0.08, z, 0.04, 1, 0, 0.2, 0.5, 0.8, 0.10, 0.026, cat, r(), 0.9) }
  }
  return d.tiles(setMat(0.9, 0.2), 27, () => 0)
}

// ветлы, липы и берёзы у изб: дома утопают в зелени, и у каждого своё дерево. Место ищем за избой, подальше от построек
export function sady (pk) {
  const r = rng(41); const out = [['willow4', 19.7, -111.9, 1.5, 2.1]]; const B = pk.head.boxes; const [cx, cy] = BEREG.at; const veil = (x, y) => { const a = Math.atan2(x - cx, y - cy) * 57.3; return a > -15 && a < -4 }; const free = (x, y, m) => !veil(x, y) && B.every(([, bx, by, , , u, v]) => Math.hypot(bx - x, by - y) > Math.hypot(u, v) * 0.8 + m) && out.every(q => Math.hypot(q[1] - x, q[2] - y) > 5.5)
  for (const [kind, x, y, , , u, v, a] of B) { if (kind !== 'izba') continue; let left = r() < 0.75 ? 1 + (r() < 0.45) : 0; for (let k = 0; k < 40 && left; k++) { const q = r() * 6.28; const d = Math.hypot(u, v) + 2.5 + 5 * r(); const X = x + Math.cos(q) * d; const Y = y + Math.sin(q) * d; if (!free(X, Y, 1.6)) continue; const t = r(); out.push(t < 0.34 ? ['willow3', X, Y, 1.05 + 0.4 * r(), r() * 6] : t < 0.6 ? ['willow4', X, Y, 1.0 + 0.4 * r(), r() * 6] : t < 0.82 ? ['birch5', X, Y, 0.75 + 0.3 * r(), r() * 6] : ['oak6', X, Y, 0.7 + 0.25 * r(), r() * 6]); left-- } }
  return out
}

// тени холоднее, чтобы закатное солнце звучало рядом с ними, а не тонуло в коричневом. Топят не везде: два десятка одинаковых дымков рябили
export const VOZDUH = y => ({ smoke: 0, light: { ...y.light, sky: [0.25, 0.33, 0.68], low: [0.14, 0.13, 0.20], hazeFar: [0.23, 0.22, 0.38], hazeSun: [0.80, 0.37, 0.20], haze: [55, 430, 0.86] }, mist: [-3.4, 2.2, 0.008], kino: { ...y.kino, halo: [0.42, 0.17, 0.05, 30], glow: 0.36 } })

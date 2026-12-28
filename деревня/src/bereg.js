// Зелень у изб и камыш у самой воды. Выбрал Андрей 28 декабря 2026 («Зелень и камера у воды»), пока только 1898 год: поле krony в years.js.
import { Dabs, V, lin, rng } from './core.js'
import { setMat } from './strokes.js'
import { WATER } from './years.js'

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

// ветлы, липы и берёзы у изб: дома утопают в зелени, и у каждого своё дерево. Место ищем за избой, подальше от построек. У пустой хаты над оврагом голо
// откуда и куда смотрит камера после ответов (view в snop.js): здесь деревьев не ставим, иначе они закроют избу и людей
const SIGHT = [[[22, 6], [2, 32]], [[-42, 164], [-60, 188]], [[-66, -26], [-80, -42]]]
// ways: тропы жителей, на них и на дорогах ничего не растёт
export function sady (pk, ways) {
  const r = rng(41); const out = [['willow4', 19.7, -111.9, 1.5, 2.1]]; const B = pk.head.boxes; const [cx, cy] = WATER.at; const veil = (x, y) => { const a = Math.atan2(x - cx, y - cy) * 57.3; return a > -15 && a < -4 }; const lines = [...ways, pk.head.road]; const far = (x, y, l, m) => l.every((a, i) => { const b = l[i + 1] || a; const u = b[0] - a[0]; const v = b[1] - a[1]; const t = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, y - a[1] - v * t) > m }); const open = (x, y) => lines.every(l => far(x, y, l, 1.8)) && SIGHT.every(l => far(x, y, l, 7.5)) && pk.head.beds.every(([bx, by, a, hu, hv]) => { const c = Math.cos(a); const s = Math.sin(a); return Math.abs((x - bx) * c + (y - by) * s) > hu + 0.5 || Math.abs((y - by) * c - (x - bx) * s) > hv + 0.5 })
  const free = (x, y, m) => !veil(x, y) && open(x, y) && B.every(([, bx, by, , , u, v]) => Math.hypot(bx - x, by - y) > Math.hypot(u, v) * 0.8 + m) && out.every(q => Math.hypot(q[1] - x, q[2] - y) > 5.5)
  for (const [kind, x, y, , , u, v, a] of B) { if (kind !== 'izba' || Math.hypot(x + 79, y + 44) < 14) continue; let left = r() < 0.75 ? 1 + (r() < 0.45) : 0; for (let k = 0; k < 40 && left; k++) { const q = r() * 6.28; const d = Math.hypot(u, v) + 2.5 + 5 * r(); const X = x + Math.cos(q) * d; const Y = y + Math.sin(q) * d; if (!free(X, Y, 1.6)) continue; const t = r(); out.push(t < 0.34 ? ['willow3', X, Y, 1.05 + 0.4 * r(), r() * 6] : t < 0.6 ? ['willow4', X, Y, 1.0 + 0.4 * r(), r() * 6] : t < 0.82 ? ['birch5', X, Y, 0.75 + 0.3 * r(), r() * 6] : ['oak6', X, Y, 0.7 + 0.25 * r(), r() * 6]); left-- } }
  // по дороге возы едут не посередине и обгоняют друг друга, поэтому у неё места больше, чем у тропы
  return out.filter(q => far(q[1], q[2], pk.head.road, 6))
}


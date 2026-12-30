// Зелень у изб и камыш у самой воды. Выбрал Андрей 28 декабря 2026 («Зелень и камера у воды»). Во всех годах, где в svet.js стоит krony.
import { Dabs, V, lin, rng } from './core.js'
import { setMat } from './strokes.js'
import { FILMS } from './filmy.js'
import { MESTA, PRUD } from './mesta.js'

// камыш у ног: [x, y, сколько стеблей, разброс]
const REEDS = [[11.1, -115.9, 170, 1.0], [8.8, -113.6, 130, 1.4], [13.2, -113.4, 60, 0.9]]
// дальний берег пруда: редкие кусты камыша крупнее, вблизи к ним не подходят.
const FAR = [[-55.4, -57.2, 34, 1.5], [-50.6, -57.4, 40, 1.9], [-45.2, -57.7, 20, 1.2], [-33.4, -57.4, 36, 1.8], [-12.8, -59.2, 30, 1.6], [5.4, -59, 34, 1.9]]
const TONE = ice => (ice ? ['#4b3d2c', '#6a573b', '#857049', '#9c8860'] : ['#1f2c22', '#2c3a26', '#3f4a2a', '#5a5a30']).map(lin); const cat = lin('#160d09')      // зимой камыш сухой
function stalks (land, d, r, list, tone) {
  for (const [cx, cy, n, s] of list) for (let i = 0; i < n; i++) {
    const a = r() * 6.28; const q = Math.sqrt(r()) * s; const x = cx + Math.cos(a) * q; const z = -(cy + Math.sin(a) * q * 0.7); const y = Math.max(land.height(x, z), land.water - 0.1); const h = 1.1 + 1.2 * r(); const lx = (r() - 0.35) * 0.5; const lz = (r() - 0.5) * 0.4; const c = tone[Math.floor(r() * 4)]
    // лист из трёх мазков, к концу клонится
    let p = [x, y, z]; for (let k = 0; k < 3; k++) { const b = 0.15 + k * 0.5; const X = V(lx * b * 2, 1 - 0.18 * k, lz * b * 2).normalize(); const l = h * 0.36; d.add(p[0] + X.x * l * 0.5, p[1] + X.y * l * 0.5, p[2] + X.z * l * 0.5, X.x, X.y, X.z, 0.2, 0.5, 0.8, l * 0.62, 0.017 * (1 - 0.25 * k), c, r(), 0.5 + 0.2 * k); p = [p[0] + X.x * l, p[1] + X.y * l, p[2] + X.z * l] }
    if (r() < 0.07) { const t = h * 0.95; for (let k = 0; k < 4; k++) d.add(x, y + t * (0.125 + k * 0.25), z, 0.02, 1, 0, 0.2, 0.5, 0.8, t * 0.16, 0.014, tone[1], r(), 0.6); d.add(x + 0.02, y + t + 0.08, z, 0.04, 1, 0, 0.2, 0.5, 0.8, 0.10, 0.026, cat, r(), 0.9) }
  }
}
export function bereg (land) {
  const r = rng(77); const d = new Dabs(); const tone = TONE(land.ice); stalks(land, d, r, REEDS, tone)
  for (const [cx, cy, n, s] of FAR) for (let i = 0; i < n; i++) { const a = r() * 6.28; const q = Math.sqrt(r()) * s; const x = cx + Math.cos(a) * q; const z = -(cy + Math.sin(a) * q * 0.45); const y = Math.max(land.height(x, z), land.water - 0.1); const h = 1.3 + 1.1 * r(); d.add(x, y + h * 0.5, z, (r() - 0.35) * 0.35, 1, (r() - 0.5) * 0.3, 0.2, 0.5, 0.8, h * 0.52, 0.035 + 0.03 * r(), tone[Math.floor(r() * 4)], r(), 0.7) }
  return d.tiles(setMat(0.9, 0.2), 27, () => 0)
}
/** ещё камыш, только для одного кадра: list как у REEDS. Вернёт сетки, показывает и прячет их тот, кто попросил */
export function kamysh (land, list) { const d = new Dabs(); stalks(land, d, rng(31), list, TONE(land.ice)); return d.tiles(setMat(0.9, 0.2), 27, () => 0) }

// ветлы, липы и берёзы у изб: дома утопают в зелени, и у каждого своё дерево. Место ищем за избой, подальше от построек. У пустой хаты над оврагом голо
// откуда и куда смотрит камера на вопросе года и после ответов (NEAR и view в историях): здесь деревьев не ставим, иначе они закроют избу и людей
const SIGHT = {
  1800: [[[8, -45], [-3, -57]], [[-4.5, 19.5], [-9.4, 27.6]], [[45.2, 46.2], [33.5, 57]], [[-46, -14], [-40, -1]], [[42, 41], [32, 57]]],
  1812: [[[109.4, -29.6], [96.4, -20.2]], [[91.4, -27.4], [81.4, -20.8]], [[58.6, -18.6], [66, -3.4]], [[108.6, -23.4], [90, -20.4]], [[103.4, -5.4], [98.4, -24]], [[68, -2], [70, 0]]],
  1861: [[[-5.4, 67.8], [-15, 88]], [[-34.6, 89.8], [-24.8, 96]], [[-1.4, 120.6], [-23.6, 125.4]], [[15.4, 22.6], [3, 60]]],
  1873: [[[96.6, 58.6], [60, 34]], [[119, 91], [56, 30]], [[-47, 171], [-25, 112]], [[-30, -37], [-70, -28]]],
  1886: [[[38.9, -19.4], [23, -26]], [[-40, 14], [-92, 58]], [[-30, -8], [-44, 50]], [[120, -4], [152, 60]]],
  // последние четыре: планы прежнего фильма, холм и полоса. Без них деревья встали бы по-другому во всех кадрах года
  1898: [[[-37, 3], [-52.8, 31]], [[22, 6], [2, 32]], [[-42, 164], [-60, 188]], [[-66, -26], [-80, -42]], [[-108.6, 97.6], [-46, 107.5]], [[-106, 99], [-46, 107.5]], [[-26, 12], [-54, 34]], [[-27.6, 13.4], [-54.4, 34]]]
}
// то же для фильма года: камера у земли и то, на что она смотрит. Когда камера идёт, считаются оба конца
const shots = year => (FILMS[year]?.shots() || []).filter(o => !o.close).flatMap(o => o.cam.map((c, i) => [c, o.at[Math.min(i, o.at.length - 1)]])).filter(([c]) => c[2] < 9).map(([c, a]) => [c.slice(0, 2), a.slice(0, 2)])
// кадр года держим открытым: перед камерой, в средней трети картины, новых деревьев нет, а у самых ног нет и сбоку
const open_ = ({ at, to }, x, y) => { const d = Math.hypot(x - at[0], y - at[1]); if (d < 9) return false; const a = Math.atan2(x - at[0], y - at[1]) - Math.atan2(to[0] - at[0], to[1] - at[1]); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > (d < 30 ? 0.36 : d < 70 ? 0.16 : 0) }

// аллея к барскому дому: в 1800-м её только посадили, к 1861-му она сомкнулась, а когда барин стал беднеть, правую сторону вырубили вместе с половиной сада. [рост деревьев, целы ли обе стороны]
const ALLEY = { 1800: [0.40, 1], 1812: [0.48, 1], 1837: [0.66, 1], 1861: [0.82, 1], 1873: [0.86, 0], 1886: [0.90, 0], 1898: [0.94, 0] }
const alley = (year, r) => { const [grown, both] = ALLEY[year]; const out = []; for (const side of both ? [-1, 1] : [-1]) for (const t of [10, 17, 24, 31]) out.push(['oak6', -62 + 0.34 * t + side * 8.6 * 0.94 + r() - 0.5, 190 - 0.94 * t + side * 8.6 * 0.34 + r() - 0.5, grown * (0.88 + 0.24 * r()), r() * 6.28]); return out }

// ways: тропы жителей, на них и на дорогах ничего не растёт
export function sady (pk, ways, year) {
  // ветла у тропы к церкви теперь по-настоящему раскидистая и закрывала вопрос 1861 года: стоит чуть дальше и пониже ростом
  const T = pk.head.trees; for (const k in T) T[k] = T[k].filter(([x, y]) => Math.hypot(x + 4, y - 74) > 1.5)
  const sight = [...SIGHT[year] || [], ...shots(year)]; const frames = Object.entries(MESTA[year]).filter(([k, o]) => k !== 'prud' && o.h).map(q => q[1]); const r = rng(41); const out = [['willow4', 19.7, -111.9, 1.5, 2.1], ['willow4', -2.9, 75.4, 0.82, 0.6], ...alley(year, r)]; const B = pk.head.boxes; const [cx, cy] = PRUD.at; const veil = (x, y) => { const a = Math.atan2(x - cx, y - cy) * 57.3; return a > -15 && a < -4 }; const lines = [...ways, pk.head.road]; const far = (x, y, l, m) => l.every((a, i) => { const b = l[i + 1] || a; const u = b[0] - a[0]; const v = b[1] - a[1]; const t = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, y - a[1] - v * t) > m }); const open = (x, y) => lines.every(l => far(x, y, l, 1.8)) && sight.every(l => far(x, y, l, 7.5)) && frames.every(o => open_(o, x, y)) && pk.head.beds.every(([bx, by, a, hu, hv]) => { const c = Math.cos(a); const s = Math.sin(a); return Math.abs((x - bx) * c + (y - by) * s) > hu + 0.5 || Math.abs((y - by) * c - (x - bx) * s) > hv + 0.5 })
  const free = (x, y, m) => !veil(x, y) && open(x, y) && B.every(([, bx, by, , , u, v]) => Math.hypot(bx - x, by - y) > Math.hypot(u, v) * 0.8 + m) && out.every(q => Math.hypot(q[1] - x, q[2] - y) > 5.5)
  for (const [kind, x, y, , , u, v, a] of B) { if (kind !== 'izba' || Math.hypot(x + 79, y + 44) < 14) continue; let left = r() < 0.75 ? 1 + (r() < 0.45) : 0; for (let k = 0; k < 40 && left; k++) { const q = r() * 6.28; const d = Math.hypot(u, v) + 2.5 + 5 * r(); const X = x + Math.cos(q) * d; const Y = y + Math.sin(q) * d; if (!free(X, Y, 1.6)) continue; const t = r(); out.push(t < 0.34 ? ['willow3', X, Y, 1.05 + 0.4 * r(), r() * 6] : t < 0.6 ? ['willow4', X, Y, 1.0 + 0.4 * r(), r() * 6] : t < 0.82 ? ['birch5', X, Y, 0.75 + 0.3 * r(), r() * 6] : ['oak6', X, Y, 0.7 + 0.25 * r(), r() * 6]); left-- } }
  // по дороге возы едут не посередине и обгоняют друг друга, поэтому у неё места больше, чем у тропы
  // начало 1800 года зритель проходит по улице пешком (nachalo.js): вдоль этого пути новых деревьев ещё нет, к 1812-му подрастут
  const walk = year === 1800 ? [[7.2, -36], [9.6, -10], [11.4, 7], [10.4, 13], [-9.2, 27.5]] : null
  return out.filter(q => far(q[1], q[2], pk.head.road, 6) && (!walk || far(q[1], q[2], walk, 7.5)))
}


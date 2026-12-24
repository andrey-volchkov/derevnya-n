// Парадная сторона, 1837 год: наследника ждут со дня на день, и деревню прихорошили там, где её видно с дороги. Какие стены побелены, решено при сборке данных (prep/parad.py), запись pk.head.parad.
// Здесь всё, что ставится вокруг: вместо плетня к дороге новый ровный забор, вдоль обочин воткнуты срубленные берёзки, а у серых стен подпорки и гнильё. Подписи нет: обман находят, просто двигая камеру.
import { rng } from './core.js'
import { Land } from './land.js'

const STEP = 6.4; const RUN = 1.913      // шаг берёзок и длина звена забора, метры
// докуда прихорошили: большая дорога у поворота, въезд, улица до церкви. gap: сколько от середины колеи до берёзок, near: на каком расстоянии от дороги плетень меняют на забор
const WAYS = [{ gap: 6.1, near: 15, from: q => q[1] > -84 && q[1] < 34 }, { gap: 3.5, near: 9.5, from: () => true }, { gap: 3.5, near: 9.5, from: q => q[1] < 82 }]
// забор там, где раньше ничего не стояло: [откуда, куда], лицо справа по ходу. Околица у ворот и огород на месте пустого двора
const RUNS = [[[80.2, -9.9], [80.6, -18.3]], [[80.8, -23.6], [79.2, -31.9]], [[4.6, 35.6], [7.6, 21.8]]]
// изба из одного фасада: [x, y, куда лицом, градусы от востока]
const FACADE = [52.6, -20.4, 97]

/** нарядить деревню: меняет плетни и деревья года и возвращает вещи, той же записью, что в THINGS (veshchi.js) */
export function parad (pk) {
  if (!pk.head.parad) return []
  const land = new Land(pk);   const { homes, path } = pk.head.parad; const r = rng(1837); const things = []; const fence = pk.head.fence; const deg = a => a * 180 / Math.PI
  const ways = WAYS.map((w, i) => ({ ...w, line: path[i].filter(w.from) })); const boxes = [...homes.map(([, , x, y, , u, v, a]) => [x, y, u, v, a]), [FACADE[0], FACADE[1], 4.4, 1.6, (FACADE[2] - 90) / 180 * Math.PI]]
  const nearest = (x, y, W = ways) => { let best = null; for (const w of W) for (const q of w.line) { const d = Math.hypot(q[0] - x, q[1] - y); if (!best || d - w.gap < best.d - best.w.gap) best = { d, q, w } } return best }
  const wall = (x, y) => Math.min(...boxes.map(([cx, cy, u, v, a]) => { const c = Math.cos(a); const s = Math.sin(a); const dx = Math.abs((x - cx) * c + (y - cy) * s) - u; const dy = Math.abs(-(x - cx) * s + (y - cy) * c) - v; return dx > 0 || dy > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) : Math.max(dx, dy) }))
  const ends = ([x, y, , a, , l]) => [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]; const rods = fence.map(ends)
  const rod = (x, y) => Math.min(...rods.map(([a, b]) => { const u = b[0] - a[0]; const v = b[1] - a[1]; const k = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v))); return Math.hypot(x - a[0] - u * k, y - a[1] - v * k) }))
  const cross = (a, b, c, d) => { const s = (p, q, t) => (q[0] - p[0]) * (t[1] - p[1]) - (q[1] - p[1]) * (t[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0 }

  // ---- забор: меняем те звенья плетня, которые первыми встречают взгляд с дороги
  const panel = (x, y, a, q) => { const side = (q[0] - x) * Math.sin(a) - (q[1] - y) * Math.cos(a); things.push(['zabor', x, y, deg(a) + (side > 0 ? 0 : 180)]) }      // лицо у звена справа по ходу
  const kept = fence.filter((f, i) => {
    const [p, e] = rods[i]; const m = [(p[0] + e[0]) / 2, (p[1] + e[1]) / 2]; const n = nearest(...m); if (n.d > n.w.near) return true
    const look = Math.abs((n.q[0] - m[0]) * Math.sin(f[3]) - (n.q[1] - m[1]) * Math.cos(f[3])) / n.d; if (look < 0.42 || rods.some((o, j) => j !== i && cross(m, n.q, ...o))) return true
    panel(...m, f[3], n.q); return false
  })
  for (const [a, b] of RUNS) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.round(l / RUN); const t = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < n; i++) things.push(['zabor', a[0] + (b[0] - a[0]) * (i + 0.5) / n, a[1] + (b[1] - a[1]) * (i + 0.5) / n, deg(t), l / n / RUN]) }
  fence.splice(0, fence.length, ...kept)

  // ---- берёзки парами по обочинам. Это обычные деревья сцены, только маленькие; на перекрёстках и у ворот их нет
  const old = Object.values(pk.head.trees).flat(); const lanes = path; const small = []
  ways.forEach((w, k) => {
    let gone = STEP / 2; w.line.slice(1).forEach((q, i) => {
      const p = w.line[i]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 9) return; const u = (q[0] - p[0]) / l; const v = (q[1] - p[1]) / l
      for (let s = STEP - gone; s < l; s += STEP) for (const side of [-1, 1]) {
        const g = w.gap + (r() - 0.5) * 0.35; const x = p[0] + u * s - v * side * g; const y = p[1] + v * s + u * side * g
        if (lanes.some((line, j) => line.some(c => Math.hypot(c[0] - x, c[1] - y) < (j === 0 ? 5.4 : j === k ? w.gap - 0.6 : 3))) || wall(x, y) < 1.3 || rod(x, y) < 0.35 || old.some(t => Math.hypot(t[0] - x, t[1] - y) < 2.6 * t[3]) || small.some(t => Math.hypot(t[0] - x, t[1] - y) < 2.4)) continue
        small.push([x, y, land.height(x, -y) - 0.08, 0.36 + r() * 0.09, r() * 6.28])
      }
      gone = (gone + l) % STEP
    })
  }); (pk.head.trees.birch5 ??= []).push(...small)

  // ---- изнанка: у серой стены напротив самой белой подпорки и куча того, что убрали с глаз
  const free = (x, y, gap) => { const own = homes.map(([, , cx, cy, , u, v, a]) => [cx, cy, u, v, a]); return own.length && wall(x, y) > gap && rod(x, y) > gap && nearest(x, y).d > 6 && !old.some(t => Math.hypot(t[0] - x, t[1] - y) < 1.6) }
  const SIDE = [[0, -1], [1, 0], [0, 1], [-1, 0]]
  homes.forEach(([kind, , cx, cy, , u, v, a, white]) => {
    const c = Math.cos(a); const s = Math.sin(a); const put = (name, k, along, out, turn, size) => { const [i, j] = SIDE[k]; const x = i * (u + out) + (i ? 0 : along); const y = j * (v + out) + (j ? 0 : along); const X = cx + x * c - y * s; const Y = cy + x * s + y * c; const fx = X + (i * c - j * s) * 1.1; const fy = Y + (i * s + j * c) * 1.1; if (!free(fx, fy, 0.75) || things.some(q => Math.hypot(q[1] - fx, q[2] - fy) < 1.7)) return false; things.push([name, X, Y, deg(a + Math.atan2(j, i)) + turn, size]); return true }
    const best = white.indexOf('1'); const grey = [0, 1, 2, 3].filter(k => white[k] === '0' && k !== 0).sort((p, q) => (q === (best + 2) % 4) - (p === (best + 2) % 4)); if (!grey.length || kind === 'shed') return
    if (kind === 'izba' || r() < 0.45) for (const k of grey) { const half = SIDE[k][0] ? v : u; if (put('podpora', k, (r() - 0.5) * half * 0.7, 0.12, 0, 0.9 + r() * 0.2)) break }
    if (kind === 'izba' || r() < 0.35) for (const k of grey) { const half = SIDE[k][0] ? v : u; if (put('gnil', k, (r() < 0.5 ? -1 : 1) * half * 0.62, 1.5, 90 + (r() - 0.5) * 30, 0.85 + r() * 0.25)) break }
  })
  things.push(['fasad', ...FACADE.slice(0, 2), FACADE[2] + 90]); return things
}

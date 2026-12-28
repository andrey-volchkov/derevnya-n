// Деревья заново: не шар на палке, а ствол, сучья и отдельные шапки листвы, между которыми видно небо.
// Прежняя крона одна: нормали смотрят от середины дерева, и свет ложится на неё как на мяч. Здесь у каждой шапки свой светлый верх и свой тёмный низ.
//   plants = await krony(plants, pause)      // pause: отдать кадр, если на экране в это время что-то показывают. Те же имена пород и тот же вид данных, что в trees.bin, остальной код разницы не видит
import { T, clamp, rng, smooth } from './core.js'

// tall рост ствола с кроной, метры; low где крона начинается, доля роста; wide полуширина; form насколько крона к верху сужается; caps сколько шапок; cap их радиус; flat насколько шапка приплюснута; hang насколько листва свисает; stems стволов; leaves мазков; lean наклон
const KIND = {
  oak2: { seed: 11, tall: 9.8, low: 0.26, wide: 5.7, form: 0.7, caps: 26, cap: 1.5, flat: 0.86, hang: 0.1, stems: 1, leaves: 30000, trunk: 0.52, lean: 0.25 },
  oak6: { seed: 23, tall: 9.6, low: 0.28, wide: 4.4, form: 0.9, caps: 21, cap: 1.35, flat: 0.88, hang: 0.1, stems: 1, leaves: 22000, trunk: 0.36, lean: 0.35 },
  apple1: { seed: 5, tall: 3.2, low: 0.30, wide: 1.9, form: 0.5, caps: 11, cap: 0.66, flat: 0.72, hang: 0.25, stems: 2, leaves: 5000, trunk: 0.11, lean: 0.45 },
  apple2: { seed: 8, tall: 3.5, low: 0.26, wide: 1.7, form: 0.8, caps: 10, cap: 0.68, flat: 0.78, hang: 0.2, stems: 3, leaves: 5000, trunk: 0.09, lean: 0.55 },
  apple3: { seed: 31, tall: 3.3, low: 0.34, wide: 2.1, form: 0.45, caps: 12, cap: 0.62, flat: 0.68, hang: 0.3, stems: 1, leaves: 5000, trunk: 0.13, lean: 0.6 },
  willow3: { seed: 14, tall: 6.4, low: 0.30, wide: 3.7, form: 0.5, caps: 17, cap: 1.0, flat: 0.8, hang: 2.3, stems: 2, leaves: 12000, trunk: 0.30, lean: 0.7 },
  willow4: { seed: 47, tall: 6.9, low: 0.26, wide: 3.4, form: 0.65, caps: 16, cap: 1.0, flat: 0.8, hang: 2.0, stems: 1, leaves: 12000, trunk: 0.36, lean: 0.9 },
  birch5: { seed: 19, tall: 10.2, low: 0.26, wide: 2.5, form: 1.25, caps: 22, cap: 0.86, flat: 0.85, hang: 1.2, stems: 1, leaves: 9000, trunk: 0.17, lean: 0.35 }
}
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l) }; const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t)
const ball = r => { const y = 2 * r() - 1; const a = r() * 6.2832; const s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s] }

// ветка: трубка вдоль ломаной, к концу тоньше
function tube (out, line, r0, r1, sides) {
  const base = out.p.length / 3; line.forEach((c, i) => {
    const t = i / (line.length - 1); const d = norm(mix(line[Math.max(i - 1, 0)], line[Math.min(i + 1, line.length - 1)], 1).map((q, k) => q - line[Math.max(i - 1, 0)][k])); const a = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); const b = cross(d, a); const r = r0 + (r1 - r0) * t
    for (let j = 0; j < sides; j++) { const f = j / sides * 6.2832; const n = a.map((q, k) => q * Math.cos(f) + b[k] * Math.sin(f)); out.p.push(...c.map((q, k) => q + n[k] * r)); out.n.push(...n.map(q => Math.round(q * 127)), 0); out.a.push(Math.floor(out.r() * 255), c[1] < 2.2 ? 217 : 150) }
    if (i) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; const u = base + (i - 1) * sides; const v = base + i * sides; out.i.push(u + j, v + j, u + k, u + k, v + j, v + k) }
  })
}
const curve = (a, m, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return mix(mix(a, m, t), mix(m, b, t), t) })

// неровный шар для тёмной середины шапки. Вблизи, издали (f) и совсем простой для отражения в пруду (m): там его размывает вода
function lump (out, C, R, flat, r, rough) {
  const g = new T.IcosahedronGeometry(1, rough); const P = g.attributes.position; const base = out.p.length / 3; const w = [ball(r), ball(r), ball(r)]
  for (let i = 0; i < P.count; i++) { const d = [P.getX(i), P.getY(i), P.getZ(i)]; const k = 1 + 0.16 * w.reduce((s, q) => s + Math.sin(3.1 * (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) + 7 * q[0]), 0) / 1.7; const y = d[1] * flat * (d[1] < 0 ? 0.62 : 1); out.p.push(C[0] + d[0] * R * k, C[1] + y * R * k, C[2] + d[2] * R * k); const n = norm([d[0], d[1] / flat, d[2]]); out.n.push(...n.map(q => Math.round(q * 127)), 0); out.i.push(base + i) }
}

async function grow (o, rest) {
  const r = rng(o.seed); const H = o.tall; const wood = { p: [], n: [], a: [], i: [], r }; const caps = []; const base = H * o.low
  // стволы: от земли вверх, каждый чуть клонится в свою сторону
  const stems = Array.from({ length: o.stems }, (_, i) => { const a = r() * 6.28 + i * 6.28 / o.stems; const s = o.lean * (0.6 + 0.8 * r()) * (o.stems > 1 ? 1.5 : 1); const top = [Math.cos(a) * s * H * 0.16, H * (0.80 - 0.12 * i), Math.sin(a) * s * H * 0.16]; const mid = [Math.cos(a + 1.3) * s * H * 0.07, H * 0.4, Math.sin(a + 1.3) * s * H * 0.07]; return curve([Math.cos(a) * o.trunk * (o.stems > 1 ? 0.9 : 0), -0.15, Math.sin(a) * o.trunk * (o.stems > 1 ? 0.9 : 0)], mid, top, 9) })
  for (const s of stems) tube(wood, s, o.trunk * (o.stems > 1 ? 0.8 : 1), o.trunk * 0.18, 9)
  // шапки: каждая новая ищет место подальше от прежних, внутри неровного силуэта
  const sway = [ball(r), ball(r)]; const width = (h, a) => o.wide * Math.max(0.12, Math.sin(Math.PI * clamp(0.16 + 0.84 * h ** (1 / (0.6 + o.form)), 0, 0.985)) ** 0.7) * (1 - 0.35 * o.form * h) * (0.78 + 0.34 * Math.sin(a * 2 + sway[0][0] * 6) * Math.sin(h * 5 + sway[1][0] * 6))
  for (let i = 0; i < o.caps; i++) {
    let best = null; let far = -1e9; for (let k = 0; k < 26; k++) { const h = r() ** 0.85; const a = r() * 6.28; const w = width(h, a) * Math.sqrt(0.22 + 0.78 * r()); const R = o.cap * (0.62 + 0.72 * r()) * (1.12 - 0.42 * h); const c = [Math.cos(a) * w, base + h * (H - base - R * 0.4), Math.sin(a) * w]; const d = Math.min(9, ...caps.map(q => Math.hypot(q.c[0] - c[0], (q.c[1] - c[1]) * 1.25, q.c[2] - c[2]) - 0.72 * (q.R + R))); const v = -Math.abs(d) + (d < 0 ? 2.2 * d : 0); if (v > far) { far = v; best = { c, R, h } } }
    caps.push(best)
  }
  caps.push({ c: [stems[0].at(-1)[0], H - o.cap * 0.5, stems[0].at(-1)[2]], R: o.cap * 0.85, h: 1 })
  // сук к каждой шапке: выходит из ближнего ствола пониже и изгибается вверх
  for (const q of caps) { const s = stems.reduce((a, b) => Math.hypot(b[6][0] - q.c[0], b[6][2] - q.c[2]) < Math.hypot(a[6][0] - q.c[0], a[6][2] - q.c[2]) ? b : a); const t = clamp((q.c[1] * 0.62) / s.at(-1)[1], 0.2, 0.95); const k = Math.min(9, Math.round(t * 9)); const a = s[k]; const m = [a[0] + (q.c[0] - a[0]) * 0.55, a[1] + (q.c[1] - a[1]) * 0.35, a[2] + (q.c[2] - a[2]) * 0.55]; const w = o.trunk * (0.42 - 0.24 * t) * (0.8 + 0.5 * r()); tube(wood, curve(a, m, q.c, 6), w, w * 0.25, 5); for (let j = 0; j < 3; j++) { const d = ball(r); d[1] = Math.abs(d[1]) * 0.6; tube(wood, curve(mix(m, q.c, 0.5), mix(m, q.c, 0.9), q.c.map((c, k) => c + d[k] * q.R * 1.05), 3), w * 0.4, w * 0.1, 4) } }
  // листва: мазки по верху и бокам шапки, снизу редко; часть выбивается за край, у ивы и берёзы свисают пряди
  const n = o.leaves; const area = caps.map(q => q.R * q.R); const all = area.reduce((a, b) => a + b, 0); const pick = []; let s = 0; for (const a of area) pick.push(s += a / all); const L = { c: [], u: [], n: [], ao: [], v: [] }; const low = Math.min(...caps.map(q => q.c[1]))
  for (let i = 0; i < n; i++) {
    if (i % 1500 === 1499) await rest()
    const x = r(); const q = caps[pick.findIndex(p => x <= p)] || caps[0]; let d = ball(r); if (d[1] < -0.15 && r() < 0.62) d[1] = -d[1]; const e = r(); const spread = e < 0.12 ? 1.04 + 0.34 * r() : 0.74 + 0.30 * Math.sqrt(r()); const lob = 1 + 0.13 * Math.sin(d[0] * 5 + q.c[0] * 9) * Math.sin(d[2] * 5 + q.c[2] * 7) + 0.08 * Math.sin(d[1] * 9 + q.c[1] * 5); let y = d[1] * o.flat * (d[1] < 0 ? 0.7 : 1) * spread * lob * q.R; let fall = 0
    if (o.hang > 1 && r() < 0.44 && d[1] < 0.55) { fall = r() ** 0.8 * o.hang * (0.55 + 0.6 * Math.abs(Math.sin(Math.atan2(d[2], d[0]) * 4 + q.c[1] * 3))) * Math.min(1, (q.c[1] - 0.9) / 2.2); y -= Math.max(0, fall) }
    const c = [q.c[0] + d[0] * q.R * spread * lob, Math.max(q.c[1] + y, 0.35), q.c[2] + d[2] * q.R * spread * lob]; const whole = norm([c[0], (c[1] - (low + H) / 2) * 0.8, c[2]]); const nn = norm(mix(norm([d[0], d[1] / o.flat, d[2]]), whole, 0.22)); const out = Math.hypot(c[0], c[2]) / o.wide; const ao = clamp((0.42 + 0.58 * smooth(-0.6, 0.65, d[1])) * (0.62 + 0.38 * smooth(0.1, 0.9, out + q.h * 0.5)) * (spread > 1 ? 1.1 : 1) * (1 - 0.16 * Math.min(fall, 2)))
    const tan = norm(cross(nn, [0.3 * (r() - 0.5), 1, 0.3 * (r() - 0.5)])); const down = norm(cross(tan, nn)); const u = fall > 0 ? [0.14 * d[0], -1, 0.14 * d[2]] : norm(tan.map((t, k) => t * (r() - 0.5) * 1.6 + down[k] * (r() < 0.5 ? 1 : -1) + nn[k] * (0.25 + 0.5 * r()))); L.c.push(c); L.u.push(norm(u)); L.n.push(nn); L.ao.push(ao); L.v.push(r())
  }
  // зимние ветки: у каждой шапки прутья от её сука наружу, каждый из трёх мазков с развилкой. У ветлы и берёзы концы свисают. ao здесь: далеко ли от ствола, к концу прут тоньше
  const B = { c: [], u: [], n: [], ao: [], v: [] }; const many = Math.round(n * 0.10 / caps.length / 4)
  for (const q of caps) for (let j = 0; j < many; j++) {
    let d = ball(r); if (d[1] < -0.1 && r() < 0.8) d[1] = -d[1]; const step = q.R * (0.30 + 0.16 * r()) * (o.hang > 1 ? 1.1 : 1); let c = q.c.map((x, k) => x + d[k] * q.R * 0.12); let u = norm([d[0], d[1] * 0.8 + 0.35, d[2]])
    for (let k = 0; k < 4; k++) {
      const fork = k === 3; if (fork) { c = B.c.at(-2); u = norm(mix(u, ball(r), 0.55)) } else u = norm(o.hang > 1 && k ? [u[0] * 0.75 + 0.25 * (r() - 0.5), u[1] - (o.hang > 2 ? 0.85 : 0.45), u[2] * 0.75 + 0.25 * (r() - 0.5)] : mix(u, ball(r), 0.22)); const mid = c.map((x, i) => x + u[i] * step * 0.5)
      if (mid[1] > 0.4) { B.c.push(mid); B.u.push(u); B.n.push(norm([mid[0] * 0.6 + d[0], 0.5, mid[2] * 0.6 + d[2]])); B.ao.push(clamp(0.25 + 0.25 * k + 0.15 * r())); B.v.push(r()) } c = c.map((x, i) => x + u[i] * step)
    }
  }
  for (let i = B.c.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); for (const l of Object.values(B)) [l[i], l[j]] = [l[j], l[i]] }
  const core = { p: [], n: [], i: [] }; const far = { p: [], n: [], i: [] }; const pond = { p: [], n: [], i: [] }; for (const q of caps) { lump(pond, q.c, q.R * 0.86, o.flat, r, 0); lump(core, q.c, q.R * 0.80, o.flat, r, 2); lump(far, q.c, q.R * 0.80, o.flat, r, 1) }
  return { wood, core, far, pond, L, B, H, low }
}

export async function krony (old, pause = null) {
  const rest = async () => { if (pause) await pause() }
  const store = {}; const kinds = { ...old.head.kinds }; const put = (k, a, c, norm = false) => { store[k] = { a, c, norm } }
  for (const [name, o] of Object.entries(KIND)) {
    const g = await grow(o, rest); await rest(); const { wood, core, far, pond, L, B } = g; const n = L.c.length; const ps = [...L.c, ...B.c].reduce((m, c) => Math.max(m, Math.abs(c[0]), Math.abs(c[1]), Math.abs(c[2])), 0) * 1.001; const K = name + '.'
    put(K + 'wp', new Float32Array(wood.p), 3); put(K + 'wn', new Int8Array(wood.n), 4, true); put(K + 'wa', new Uint8Array(wood.a), 2, true); put(K + 'wi', new Uint32Array(wood.i), 1)
    for (const [tag, q] of [['l', L], ['t', B]]) { const m = q.c.length; const c = new Int16Array(m * 4); const u = new Int8Array(m * 4); const nn = new Int8Array(m * 4); for (let i = 0; i < m; i++) { for (let k = 0; k < 3; k++) { c[i * 4 + k] = Math.round(q.c[i][k] / ps * 32767); u[i * 4 + k] = Math.round(q.u[i][k] * 127); nn[i * 4 + k] = Math.round(q.n[i][k] * 127) } c[i * 4 + 3] = Math.round(q.ao[i] * 32767); u[i * 4 + 3] = Math.round((q.v[i] * 2 - 1) * 127) } put(K + tag + 'c', c, 4, true); put(K + tag + 'u', u, 4, true); put(K + tag + 'n', nn, 4, true) }
    for (const [tag, q] of [['b', core], ['f', far], ['m', pond]]) { put(K + tag + 'p', new Float32Array(q.p), 3); put(K + tag + 'n', new Int8Array(q.n), 4, true); put(K + tag + 'i', new Uint32Array(q.i), 1) }
    kinds[name] = { ...old.head.kinds[name], ps, n, all: n, twigs: B.c.length, wood: wood.i.length / 3, core: core.i.length / 3, far: far.i.length / 3, oval: [0, (g.low + g.H) / 2 - 0.2, 0, o.wide * 1.05, (g.H - g.low) / 2 + 0.6] }
  }
  return { head: { ...old.head, kinds }, has: k => k in store || old.has(k), arr: k => store[k]?.a ?? old.arr(k), at: (k, C = T.BufferAttribute) => store[k] ? new C(store[k].a, store[k].c, store[k].norm) : old.at(k, C) }
}

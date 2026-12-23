// Проверка расстановки людей: проводим каждого по всему пути и смотрим, не идёт ли он сквозь стену, плетень, ствол, пруд, скотину или к самой камере на точке обзора.
//   npx vite build && node tools/lyudi.mjs 1898
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'

const { page, close } = await open({ query: `?shot&god=${process.argv[2] || 1898}`, width: 320, height: 200, root: fileURLToPath(new URL('../dist', import.meta.url)) })
await page.waitForFunction(() => window.app, null, { timeout: 60000 }); const fault = await page.evaluate(() => window.app.ready.then(() => window.app.folk ? '' : 'в этом году настоящих людей нет', e => String(e.stack || e))); if (fault) { console.log(fault); await close(); process.exit(1) }
const res = await page.evaluate(() => {
  const a = window.app; const R = a.rig; const F = a.folk; const herd = Object.entries(a.view.figures).filter(([k]) => !/^(man|hen|goose)/.test(k)).flatMap(([k, l]) => l.map(q => [k, q[0], -q[1], /cow|horse/.test(k) ? 1.3 : 0.7]));
  // воз стоит за лошадью; две последние пасутся без возов
  for (const [k, l] of Object.entries(a.view.figures)) if (/^horse[0-3]/.test(k)) for (const q of l) herd.push(['воз', q[0] - 3.2 * Math.cos(q[3]), -(q[1] - 3.2 * Math.sin(q[3])), 1.7]); const spots = Object.keys(a.points).map(k => [k, R.spot(k)[0]]); const out = []
  F.men.forEach((m, i) => {
    const bad = {}; const note = (k, d, p) => { if (!bad[k] || d < bad[k][0]) bad[k] = [+d.toFixed(2), +p.x.toFixed(1), +(-p.z).toFixed(1)] }; const long = m.way ? m.way.long / (m.act.speed * m.tall) : 0; let steep = 0; let last = null
    for (let t = 0; t <= long; t += long ? Math.min(0.25, long) : 1) {
      m.side = m.slip = 0; F.where(m, t - m.late); const p = m.at; const { x, z } = p; const g = a.land.height(x, z)
      for (const o of R.near(x, z)) {
        if (o.t === 0) { const dx = x - o.x; const dz = -(z - o.z); const u = Math.abs(dx * o.c + dz * o.s) - o.u; const v = Math.abs(-dx * o.s + dz * o.c) - o.v; const q = Math.max(u, v); if (m.way && q < 0.35 && g < o.y1) note('стена', q, p) } else if (o.t === 2) { const q = Math.hypot(x - o.x, z - o.z) - o.r + 0.5; if (q < 0.5) note('ствол', q, p) } else if (o.t === 3) { const ax = o.x1 - o.x; const az = o.z1 - o.z; const k = Math.min(1, Math.max(0, ((x - o.x) * ax + (z - o.z) * az) / (ax * ax + az * az))); const q = Math.hypot(x - o.x - ax * k, z - o.z - az * k); if (q < 0.4) note('плетень', q, p) }
      }
      if (g < a.land.water + 0.12) note('вода', g - a.land.water, p); for (const [k, hx, hz, r] of herd) { const q = Math.hypot(x - hx, z - hz) - r; if (q < 0) note(k, q, p) } for (const [k, c] of spots) { const q = Math.hypot(x - c.x, z - c.z, c.y - Math.min(c.y, g + 1.5)); if (q < 3.4) note('камера ' + k, q, p) }
      if (last) steep = Math.max(steep, Math.abs(g - last.g) / Math.max(0.05, Math.hypot(x - last.x, z - last.z))); last = { x, z, g }
    }
    if (steep > 0.55) bad['круто'] = +steep.toFixed(2); out.push([`${i} ${m.who} ${m.act ? a.cast[i].act : ''}`, m.way ? `${Math.round(m.way.long)} м, ${Math.round(long)} с` : 'на месте', bad])
  })
  // час жизни: не наступают ли друг на друга и не отступают ли при этом в стену, плетень или воду
  const met = {}; const L = F.free; const hit = (k, d, t) => { const q = met[k] ||= { d: 9, s: 0, t }; q.d = Math.min(q.d, d); q.s += 0.05 }
  for (let t = 0; t < 3600; t += 0.05) {
    F.part(t); for (const m of L) F.where(m, t); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const d = Math.hypot(L[i].at.x - L[j].at.x, L[i].at.z - L[j].at.z); if (d < 0.5) hit(`${F.men.indexOf(L[i])} ${L[i].who} и ${F.men.indexOf(L[j])} ${L[j].who}`, d, t) }
    for (const m of L) { if (Math.abs(m.side) < 0.1) continue; const { x, z } = m.at; const name = `${F.men.indexOf(m)} ${m.who}: `; if (a.land.height(x, z) < a.land.water + 0.05) hit(name + 'вода', 0, t); for (const o of R.near(x, z)) { if (o.t === 0) { const dx = x - o.x; const dz = -(z - o.z); const q = Math.max(Math.abs(dx * o.c + dz * o.s) - o.u, Math.abs(-dx * o.s + dz * o.c) - o.v); if (q < 0.2 && a.land.height(x, z) < o.y1) hit(name + 'стена', q, t) } else if (o.t === 3) { const ax = o.x1 - o.x; const az = o.z1 - o.z; const k = Math.min(1, Math.max(0, ((x - o.x) * ax + (z - o.z) * az) / (ax * ax + az * az))); const q = Math.hypot(x - o.x - ax * k, z - o.z - az * k); if (q < 0.25) hit(name + 'плетень', q, t) } } for (const [k, hx, hz, r] of herd) { const q = Math.hypot(x - hx, z - hz) - r; if (q < -0.2) hit(name + k, q, t) } }
  }
  for (const [k, q] of Object.entries(met)) out.push([k, `${q.s.toFixed(1)} с из часа`, { ближе: [+q.d.toFixed(2), q.s < 10 ? 'на ' + q.t.toFixed(0) + ' с' : 'на ' + q.t.toFixed(0) + ' с, долго', q.s < 10 ? 'мелочь' : ''] }]); return out
})
let n = 0; for (const [who, way, bad] of res) { const b = Object.entries(bad); n += b.filter(([, v]) => v[2] !== 'мелочь').length; console.log(who.padEnd(22), way.padEnd(16), b.length ? b.map(([k, v]) => `${k} ${v}`).join('; ') : 'чисто') }
console.log(n ? `Замечаний: ${n}` : 'Все идут чисто'); await close(); process.exit(n ? 1 : 0)

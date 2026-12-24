// Проверка расстановки людей: проводим каждого по всему пути и смотрим, не идёт ли он сквозь стену, плетень, ствол, пруд, скотину или к самой камере на точке обзора.
// Потом звери и птицы из LIFE: полчаса жизни каждого, не заходят ли они в стены, плетни и воду и не идёт ли кто сквозь бельё.
//   npx vite build && node tools/lyudi.mjs 1898
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'

const { page, close } = await open({ query: `?shot&god=${process.argv[2] || 1898}`, width: 320, height: 200, root: fileURLToPath(new URL('../dist', import.meta.url)) })
await page.waitForFunction(() => window.app, null, { timeout: 60000 }); const fault = await page.evaluate(() => window.app.ready.then(() => window.app.folk ? '' : 'в этом году настоящих людей нет', e => String(e.stack || e))); if (fault) { console.log(fault); await close(); process.exit(1) }
const res = await page.evaluate(() => {
  const a = window.app; const R = a.rig; const F = a.folk; const herd = Object.entries(a.view.figures).filter(([k]) => !/^(man|hen|goose)/.test(k)).flatMap(([k, l]) => l.map(q => [k, q[0], -q[1], /cow|horse/.test(k) ? 1.3 : 0.7]));
  const zoo = a.view.zoo; for (const b of zoo?.list || []) if (b.kind === 'dogs' || b.kind === 'konura') herd.push([b.kind === 'dogs' ? 'спящая собака' : 'конура', b.x, b.z, 0.75])
  const ropes = (zoo?.life.wash?.lines || []).map(q => [q.from[0], -q.from[1], q.to[0], -q.to[1]]); const rope = (x, z) => { let d = 9; for (const [x0, z0, x1, z1] of ropes) { const ax = x1 - x0; const az = z1 - z0; const k = Math.min(1, Math.max(0, ((x - x0) * ax + (z - z0) * az) / (ax * ax + az * az))); d = Math.min(d, Math.hypot(x - x0 - ax * k, z - z0 - az * k)) } return d }
  const spots = Object.keys(a.points).map(k => [k, R.spot(k)[0]]); const out = []
  F.men.forEach((m, i) => {
    if (m.ride || m.led) return // эти едут или идут при возе, их путь проверяется вместе с возом; а кого ведёт рассказ, проверяем по его тропам ниже
    const bad = {}; const note = (k, d, p) => { if (!bad[k] || d < bad[k][0]) bad[k] = [+d.toFixed(2), +p.x.toFixed(1), +(-p.z).toFixed(1)] }; const long = m.tale ? F.tale.turn : m.way ? m.way.long / (m.act.speed * m.tall) : 0; let steep = 0; let last = null
    for (let t = 0; t <= long; t += long ? Math.min(0.25, long) : 1) {
      m.side = m.slip = 0; F.where(m, t - m.late); const p = m.at; const { x, z } = p; const g = a.land.height(x, z)
      for (const o of R.near(x, z)) {
        if (o.t === 0) { const dx = x - o.x; const dz = -(z - o.z); const u = Math.abs(dx * o.c + dz * o.s) - o.u; const v = Math.abs(-dx * o.s + dz * o.c) - o.v; const q = Math.max(u, v); if (m.way && q < 0.35 && g < o.y1) note('стена', q, p) } else if (o.t === 2) { const q = Math.hypot(x - o.x, z - o.z) - o.r + 0.5; if (q < 0.5) note('ствол', q, p) } else if (o.t === 3) { const ax = o.x1 - o.x; const az = o.z1 - o.z; const k = Math.min(1, Math.max(0, ((x - o.x) * ax + (z - o.z) * az) / (ax * ax + az * az))); const q = Math.hypot(x - o.x - ax * k, z - o.z - az * k); if (q < 0.4) note('плетень', q, p) }
      }
      if (rope(x, z) < 0.7) note('бельё', rope(x, z), p); if (g < a.land.water + 0.12) note('вода', g - a.land.water, p); for (const [k, hx, hz, r] of herd) { const q = Math.hypot(x - hx, z - hz) - r; if (q < 0) note(k, q, p) } for (const [k, c] of spots) { const q = Math.hypot(x - c.x, z - c.z, c.y - Math.min(c.y, g + 1.5)); if (q < 3.4) note('камера ' + k, q, p) }
      if (last) steep = Math.max(steep, Math.abs(g - last.g) / Math.max(0.05, Math.hypot(x - last.x, z - last.z))); last = { x, z, g }
    }
    if (steep > 0.55) bad['круто'] = +steep.toFixed(2); out.push([`${i} ${m.who} ${a.cast[i]?.who === m.who && typeof a.cast[i].act === 'string' ? a.cast[i].act : ''}`, m.way ? `${Math.round(m.way.long)} м, ${Math.round(long)} с` : 'на месте', bad])
  })
  // тропы рассказа: первый идёт посередине, остальные по бокам
  for (const [key, w] of Object.entries(a.story?.tracks || {})) for (const off of a.story.answers[key].row ? [-0.5, 0, 0.5] : [-1, 0, 1].map(q => q * (a.story.answers[key].wide || 1))) {      // втроём идут почти гуськом
    const bad = {}; const note = (k, d, p) => { if (!bad[k] || d < bad[k][0]) bad[k] = [+d.toFixed(2), +p.x.toFixed(1), +(-p.z).toFixed(1)] }; let last = null; let steep = 0
    for (let d = 0; d <= w.long - 5; d += 0.25) {
      const p = w.side(d, off, new a.T.Vector3()); const { x, z } = p; const g = a.land.height(x, z); if (last) steep = Math.max(steep, Math.abs(g - last.g) / Math.max(0.05, Math.hypot(x - last.x, z - last.z))); last = { x, z, g }; if (g < a.land.water + 0.12) note('вода', g - a.land.water, p); for (const [k, hx, hz, r] of herd) { const q = Math.hypot(x - hx, z - hz) - r; if (q < 0) note(k, q, p) }
      for (const o of R.near(x, z)) { if (o.t === 0) { const dx = x - o.x; const dz = -(z - o.z); const q = Math.max(Math.abs(dx * o.c + dz * o.s) - o.u, Math.abs(-dx * o.s + dz * o.c) - o.v); if (q < 0.25 && g < o.y1) note('стена', q, p) } else if (o.t === 2) { const q = Math.hypot(x - o.x, z - o.z) - o.r + 0.5; if (q < 0.4) note('ствол', q, p) } else if (o.t === 3) { const ax = o.x1 - o.x; const az = o.z1 - o.z; const k = Math.min(1, Math.max(0, ((x - o.x) * ax + (z - o.z) * az) / (ax * ax + az * az))); const q = Math.hypot(x - o.x - ax * k, z - o.z - az * k); if (q < 0.25) note('плетень', q, p) } }
    }
    if (steep > 0.8) bad['круто'] = +steep.toFixed(2); out.push([`рассказ ${key}, ${off ? off < 0 ? 'слева' : 'справа' : 'посередине'}`, `${Math.round(w.long)} м`, bad])
  }
  // час жизни: не наступают ли друг на друга и не отступают ли при этом в стену, плетень или воду
  const met = {}; const L = [...F.free, ...F.men.filter(m => m.tale)]; const G = a.teams ? a.teams.teams : []; const hit = (k, d, t) => { const q = met[k] ||= { d: 9, s: 0, t }; q.d = Math.min(q.d, d); q.s += 0.05 }
  for (let t = 0; t < 3600; t += 0.05) {
    for (const o of G) a.teams.where(o, t); F.part(t); for (const m of L) F.where(m, t);
    // человек и воз: воз с лошадью это прямоугольник 5,4 на 1,9 м, рядом ещё возчик
    for (const o of G) for (const m of L) { const dx = m.at.x - o.place.x; const dz = m.at.z - o.place.z; if (Math.abs(dx) + Math.abs(dz) > 9) continue; const u = Math.abs(dx * o.cos - dz * o.sin - 1.35) - 2.75; const v = Math.abs(dx * o.sin + dz * o.cos) - 0.95; const q = Math.max(u, v); if (q < 0.3) hit(`${F.men.indexOf(m)} ${m.who} и воз ${o.row}`, q, t) } for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const d = Math.hypot(L[i].at.x - L[j].at.x, L[i].at.z - L[j].at.z); if (d < 0.5) hit(`${F.men.indexOf(L[i])} ${L[i].who} и ${F.men.indexOf(L[j])} ${L[j].who}`, d, t) }
    for (const m of L) { if (Math.abs(m.side) < 0.1) continue; const { x, z } = m.at; const name = `${F.men.indexOf(m)} ${m.who}: `; if (a.land.height(x, z) < a.land.water + 0.05) hit(name + 'вода', 0, t); for (const o of R.near(x, z)) { if (o.t === 0) { const dx = x - o.x; const dz = -(z - o.z); const q = Math.max(Math.abs(dx * o.c + dz * o.s) - o.u, Math.abs(-dx * o.s + dz * o.c) - o.v); if (q < 0.2 && a.land.height(x, z) < o.y1) hit(name + `стена (${o.x.toFixed(0)}, ${(-o.z).toFixed(0)})`, q, t) } else if (o.t === 3) { const ax = o.x1 - o.x; const az = o.z1 - o.z; const k = Math.min(1, Math.max(0, ((x - o.x) * ax + (z - o.z) * az) / (ax * ax + az * az))); const q = Math.hypot(x - o.x - ax * k, z - o.z - az * k); if (q < 0.25) hit(name + 'плетень', q, t) } } for (const [k, hx, hz, r] of herd) { const q = Math.hypot(x - hx, z - hz) - r; if (q < -0.2) hit(name + k, q, t) } }
  }
  // сами возы: полчаса пути каждого, не задевают ли стены, стволы, плетни, воду и встречных и не подходят ли к камере на точке обзора
  const cart = {}; const note = (k, d, o, t) => { const q = cart[k]; if (!q || d < q[0]) cart[k] = [+d.toFixed(2), +o.place.x.toFixed(1), +(-o.place.z).toFixed(1), Math.round(t)] }
  const inside = (o, x, z) => { const dx = x - o.place.x; const dz = z - o.place.z; return Math.max(Math.abs(dx * o.cos - dz * o.sin - 1.35) - 2.75, Math.abs(dx * o.sin + dz * o.cos) - 0.95) }
  // если воз лишь проходит рядом с точкой обзора, камера отступает сама; замечание только тому, кто едет прямо в неё
  for (let t = 0; t < 1800; t += 0.1) {
    for (const o of G) a.teams.where(o, t)
    for (const o of G) {
      if (!o.show) continue; const name = `воз ${o.row}: `
      for (const q of G) if (q !== o && q.show) for (const u of [-1.3, 0, 1.4, 2.8, 4.1]) for (const v of [-0.85, 0.85]) { const d = inside(q, o.place.x + o.cos * u + o.sin * v, o.place.z - o.sin * u + o.cos * v); if (d < 0.35) note(name + 'другой воз ' + q.row, d, o, t) }
      if (o.fast ? Math.round(t * 10) % 2 : Math.round(t * 10) % 5) continue; const { x, z } = o.place; const cx = x + o.cos * 1.35; const cz = z - o.sin * 1.35; if (a.land.height(x, z) < a.land.water + 0.1) note(name + 'вода', 0, o, t); if (Math.abs(o.tilt) > 0.4 || Math.abs(o.roll) > 0.4) note(name + 'круто', -Math.max(Math.abs(o.tilt), Math.abs(o.roll)), o, t)
      for (const [k, c] of spots) { const q = inside(o, c.x, c.z); if (q < 0.5) note(name + 'камера ' + k, q, o, t) }
      for (const w of R.near(cx, cz)) { if (w.t === 0) { for (const u of [-1.3, 1.4, 4.1]) for (const v of [-0.95, 0.95]) { const dx = x + o.cos * u + o.sin * v - w.x; const dz = -(z - o.sin * u + o.cos * v - w.z); const q = Math.max(Math.abs(dx * w.c + dz * w.s) - w.u, Math.abs(-dx * w.s + dz * w.c) - w.v); if (q < 0.4 && a.land.height(x, z) < w.y1) note(name + `стена (${w.x.toFixed(0)}, ${(-w.z).toFixed(0)})`, q, o, t) } } else if (w.t === 2) { const q = inside(o, w.x, w.z) - w.r + 0.5; if (q < 0.4) note(name + 'ствол', q, o, t) } else if (w.t === 3) for (let k = 0; k <= 1; k += 0.1) { const q = inside(o, w.x + (w.x1 - w.x) * k, w.z + (w.z1 - w.z) * k); if (q < 0.4) note(name + 'плетень', q, o, t) } }
    }
  }
  for (const o of G) { const bad = Object.entries(cart).filter(([k]) => k.startsWith(`воз ${o.row}: `)); out.push([`воз ${o.row} ${o.fast ? 'бричка' : o.load}`, 'полчаса', Object.fromEntries(bad.map(([k, v]) => [k.slice(k.indexOf(':') + 2), v]))]) }
  // звери: полчаса через полсекунды. Собака при бричке бежит по дороге, поэтому её смотрим чаще
  const wild = {}; for (let t = 0; zoo && t < 1800; t += 0.25) {
    for (const o of G) a.teams.where(o, t); zoo.teams = a.teams; for (const b of zoo.list) {
      if (/rook|swallow|cow|sheep|horse|dogs|konura/.test(b.kind) || (b.kind !== 'dog' && t % 0.5)) continue; zoo.live(b, t, []); const { x, z } = b.s; const name = `${b.kind}${b.march ? ' гуськом' : ''}`; const say = (k, d) => { const q = wild[name] ||= {}; if (!q[k] || d < q[k][0]) q[k] = [+d.toFixed(2), +x.toFixed(1), +(-z).toFixed(1), Math.round(t)] }
      for (const o of R.near(x, z)) { if (o.t === 0) { const dx = x - o.x; const dz = -(z - o.z); const q = Math.max(Math.abs(dx * o.c + dz * o.s) - o.u, Math.abs(-dx * o.s + dz * o.c) - o.v); if (q < 0.05 && a.land.height(x, z) < o.y1) say('стена', q) } else if (o.t === 2) { const q = Math.hypot(x - o.x, z - o.z) - o.r + 0.5; if (q < 0.1) say('ствол', q) } else if (o.t === 3) { const ax = o.x1 - o.x; const az = o.z1 - o.z; const k = Math.min(1, Math.max(0, ((x - o.x) * ax + (z - o.z) * az) / (ax * ax + az * az))); const q = Math.hypot(x - o.x - ax * k, z - o.z - az * k); if (q < 0.1) say('плетень', q) } }
      if (/hen|dog/.test(b.kind) && a.land.height(x, z) < a.land.water + 0.05) say('вода', 0); if (b.kind === 'dog' || b.march || b.grow === 1.22) for (const [k, hx, hz, r] of herd) if (k !== 'конура') { const q = Math.hypot(x - hx, z - hz) - r; if (q < -0.2) say(k, q) } if (b.kind === 'dog') for (const o of G) { const q = inside(o, x, z); if (q < 0.15) say('воз ' + o.row, q) } } }
  if (zoo) for (const k of new Set(zoo.list.map(b => `${b.kind}${b.march ? ' гуськом' : ''}`))) if (!/rook|swallow|cow|sheep|horse|dogs|konura/.test(k)) out.push([k, 'полчаса', wild[k] || {}])
  for (const [k, q] of Object.entries(met)) out.push([k, `${q.s.toFixed(1)} с из часа`, { ближе: [+q.d.toFixed(2), q.s < 10 ? 'на ' + q.t.toFixed(0) + ' с' : 'на ' + q.t.toFixed(0) + ' с, долго', q.s < 10 ? 'мелочь' : ''] }]); return out
})
let n = 0; for (const [who, way, bad] of res) { const b = Object.entries(bad); n += b.filter(([, v]) => v[2] !== 'мелочь').length; console.log(who.padEnd(22), way.padEnd(16), b.length ? b.map(([k, v]) => `${k} ${v}`).join('; ') : 'чисто') }
console.log(n ? `Замечаний: ${n}` : 'Все идут чисто'); await close(); process.exit(n ? 1 : 0)

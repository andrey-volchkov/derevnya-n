// Проверка кадров года: не проходит ли кто у самой камеры, не упирается ли она во что-нибудь по дороге. Полчаса жизни деревни за минуту.
//   npx vite build && node tools/kadry.mjs 1898
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'

const { page, close } = await open({ query: `?shot&god=${process.argv[2] || 1898}`, width: 320, height: 180, root: fileURLToPath(new URL('../dist', import.meta.url)) })
await page.waitForFunction(() => window.app, null, { timeout: 60000 }); await page.evaluate(() => window.app.ready)
const res = await page.evaluate(() => {
  const a = window.app; const R = a.rig; const out = []; const cone = (p, t, v) => { const d = Math.hypot(v.x - p.x, v.z - p.z); const q = Math.atan2(v.x - p.x, v.z - p.z) - Math.atan2(t.x - p.x, t.z - p.z); return [d, Math.atan2(Math.sin(q), Math.cos(q)) * -180 / Math.PI] }
  for (const [key, name] of a.kadry.list) {
    a.kadry.key = null; a.kadry.go(key, true); const { p, t, way } = R.base; const best = {}; const note = (n, v, time, most) => { const [d, q] = cone(p, t, v); if (d < most && Math.abs(q) < 48 && (!best[n] || d < best[n][0])) best[n] = [+d.toFixed(1), Math.round(q), Math.round(time)] }
    for (let k = 0; k <= 20; k++) { const q = p.clone().addScaledVector(way, k / 20); const s = R.sdf(q.x, q.y, q.z); const h = q.y - a.land.height(q.x, q.z); if (s < 0.1 || h < 0.8) { best['сама камера'] = [+s.toFixed(2), `до земли ${h.toFixed(1)}`, k / 20]; break } }
    const F = a.folk; const zoo = a.view.zoo; for (let time = 0; time < 1800; time += 1) {
      for (const m of F?.men || []) { if (m.off || m.gone || m.ride) continue; F.where(m, time); if (!m.away) note(`${m.who}/${m.row}${m.way ? ' идёт' : ''}`, m.at, time, 14) }
      for (const o of F?.teams?.teams || []) { F.teams.where(o, time); if (o.show) { note(`воз ${o.row}`, o.horse.at, time, 14); note(`воз ${o.row}`, o.place, time, 14) } }
      if (time % 5 === 0) for (const b of zoo?.list || []) if (Number.isFinite(b.x) && Number.isFinite(b.z)) note(`${b.kind}`, b, time, 9)
    }
    for (const [k, l] of Object.entries(a.view.figures || {})) for (const q of l) note(`${k} стоит`, { x: q[0], z: q[1] }, 0, 12)
    out.push([key, name, a.kadry.away.length, best])
  }
  return out
})
for (const [key, name, away, best] of res) console.log(`${process.argv[2]} ${key} «${name}»: спрятано прохожих ${away}.`, Object.entries(best).map(([k, v]) => `${k}: ${v.join(' ')}`).join('; ') || 'у камеры никого')
await close()

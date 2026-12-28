// Раскадровка фильма года (src/filmy.js) и проверка пути камеры. Сначала npx vite build.
//   node деревня/tools/film.mjs '{"god":1812,"mind":{"1800":"ovrag"},"at":[0.03,0.5,0.97],"only":[0,1],"out":"/tmp/shots/film"}'
// mind: что зритель выбрал раньше; at: какие доли каждого плана снять; only: номера планов, без него все; draw: false только проверка.
// Печатает для каждого плана: сколько метров до ближайшей стены или кроны, до земли, до людей и что закрывает взгляд.
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'

const cfg = JSON.parse(process.argv[2]); const out = cfg.out || '/tmp/shots/film'; fs.mkdirSync(out, { recursive: true })
const { page, close } = await open({ query: `?shot&god=${cfg.god}`, width: cfg.w || 640, height: cfg.h || 360, root: fileURLToPath(new URL('../dist', import.meta.url)) })
if (cfg.mind) { await page.evaluate(m => localStorage.setItem('derevnya-n', JSON.stringify(m)), cfg.mind); await page.reload() }
await page.waitForFunction(() => window.app, null, { timeout: 60000 }); const fault = await page.evaluate(() => window.app.ready.then(() => '', e => String(e.stack || e))); if (fault) { console.log('Сбой:', fault); await close(); process.exit(1) }
const n = await page.evaluate(() => { const a = window.app; const k = a.kino; window.list = k.films(a.year); k.lay(); return window.list.length })
for (let i = 0; i < n; i++) {
  if (cfg.only && !cfg.only.includes(i)) continue
  const r = await page.evaluate(i => {
    const a = window.app; const k = a.kino; a.U.uTime.value = 40 + i * 7; const q = window.list[i]; if (q.zero != null) a.U.uTime.value = 40 + q.zero; k.back(); q.on?.(a); k.fill(q.fill); const o = window.now = k.make(q); a.kino.at = o.t(0); const far = { wall: 99, floor: 99, men: 99, shut: 0 }; const P = a.camera.position; const R = a.rig
    a.draw(); k.clear(o); for (let j = 0; j <= 60; j++) {
      const u = o.pace(j / 60); const p = o.p(u); const at = o.t(u); const w = R.sdf(p.x, p.y, p.z); if (w < far.wall) { far.wall = w; far.when = j / 60 } far.floor = Math.min(far.floor, p.y - Math.max(a.land.height(p.x, p.z), a.land.water)); for (const m of a.folk?.men || []) if (!m.gone) far.men = Math.min(far.men, Math.hypot(p.x - m.at.x, p.y - m.at.y - 1, p.z - m.at.z))
      const d = at.clone().sub(p); const l = d.length(); d.normalize(); for (let s = 1.5; s < l - 2.5; s += 0.4) if (R.sdf(p.x + d.x * s, p.y + d.y * s, p.z + d.z * s) < -0.9) { far.shut++; break }
    }
    return { ...Object.fromEntries(Object.entries(far).map(([n, v]) => [n, +v.toFixed(2)])), sec: q.sec, hid: k.hidden.length, line: (q.lines || []).map(l => l[1]).join(' / ') }
  }, i)
  console.log(`${cfg.god} план ${i}: ${r.sec} с, до стен ${r.wall} (на ${r.when}), до земли ${r.floor}, до людей ${r.men}, взгляд закрыт ${r.shut} из 61, ушли ${r.hid}. ${r.line}`)
  if (cfg.draw !== false) for (const [j, f] of (cfg.at || [0.03, 0.5, 0.97]).entries()) {
    const url = await page.evaluate(([f, i]) => { const a = window.app; const o = window.now; const u = o.pace(f); a.U.uTime.value = 40 + (o.zero ?? i * 7) + o.sec * f; const [x, y = x] = [o.lens ?? 40].flat(); a.camera.position.copy(o.p(u)); a.lens(x + (y - x) * u); a.camera.up.set(0, 1, 0); a.camera.lookAt(o.t(u)); if (o.zero != null) a.kino.play.step(o.zero + o.sec * f, o, 0); a.draw(); a.draw(); return a.renderer.domElement.toDataURL('image/jpeg', 0.9) }, [f, i])
    fs.writeFileSync(`${out}/${cfg.name || cfg.god}-${i}-${j}.jpg`, Buffer.from(url.split(',')[1], 'base64'))
  }
}
await close()

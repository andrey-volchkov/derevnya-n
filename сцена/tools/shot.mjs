// Снять кадры собранной страницы и посчитать треугольники. Сначала npx vite build.
//   node сцена/tools/shot.mjs '{"w":1600,"h":900,"mode":"smooth","shots":[{"n":"дорога","go":"road"},{"n":"крыша","p":[8.5,-9.5,5.6],"t":[2.2,-1,4.7],"f":30}]}'
// Кадр: n имя, go точка (road, yard, oak) или p откуда и t куда (метры исходной сцены: x вправо, y на север, z вверх), f угол, mode режим, forty сорок дворов, js любой код (a это window.app).
// Кадры ложатся в /tmp/shots или в папку out. Рисует процессор, поэтому скорость по этим кадрам не оценивать.
import fs from 'node:fs'
import path from 'node:path'
import { open } from './page.mjs'

const cfg = JSON.parse(process.argv[2]); const out = cfg.out || '/tmp/shots'; fs.mkdirSync(out, { recursive: true })
const { page, close } = await open({ query: `?shot&mode=${cfg.mode || 'smooth'}`, width: cfg.w, height: cfg.h })
await page.waitForFunction(() => window.app, null, { timeout: 60000 })
const fault = await page.evaluate(() => Promise.race([window.app.ready.then(() => '', e => e.message), new Promise(done => setTimeout(() => done('не дождались загрузки'), 170000))]))
if (fault) { console.log('Сбой:', fault); await close(); process.exit(1) }

for (const s of cfg.shots) {
  const r = await page.evaluate(async s => {
    const a = window.app; if (s.mode && s.mode !== a.key) { a.setMode(s.mode); a.resize() } if (s.forty !== undefined) a.setForty(s.forty); if (s.js) await eval(s.js)
    if (s.go) { a.rig.jump(s.go); a.rig.aim(); a.camera.fov = s.f || 40; a.camera.updateProjectionMatrix() } if (s.p) a.look(s.p, s.t, s.f || 40); a.U.uTime.value = s.time || 3; a.draw()
    const sum = {}; const add = (k, n) => { sum[k] = (sum[k] || 0) + n }; const size = m => (m.geometry.instanceCount || 1) * m.geometry.index.count / 3
    for (const o of a.world.roofs) if (o.me.visible) add('солома', size(o.me)); for (const o of a.world.crowns) if (o.me.visible) add('листва', size(o.me))
    for (const [k, c] of a.world.crowds) c.meshes.forEach((m, i) => { if (m.visible) add(/^wattle/.test(k) ? 'плетень' : 'постройки и мелочи', m.count * c.levels[i].geo.index.count / 3) })
    add('трава', a.parts['трава']); const all = a.renderer.info.render.triangles; add('остальное', all - Object.values(sum).reduce((x, y) => x + y, 0))
    return { url: a.renderer.domElement.toDataURL('image/jpeg', 0.94), all, calls: a.renderer.info.render.calls, sum, gl: a.renderer.getContext().getError() }
  }, s)
  const file = path.join(out, s.n + '.jpg'); fs.writeFileSync(file, Buffer.from(r.url.split(',')[1], 'base64')); const mln = x => (x / 1e6).toFixed(2)
  console.log(`${file}: ${mln(r.all)} млн треугольников, вызовов ${r.calls}${r.gl ? ', ошибка GL ' + r.gl : ''}. ${Object.entries(r.sum).map(([k, v]) => `${k} ${mln(v)}`).join(', ')}`)
}
await close()

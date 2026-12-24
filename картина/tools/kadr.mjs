// Снять кадры картины: node картина/tools/kadr.mjs '{"out":"/tmp/shots/k","w":1600,"h":900,"shots":[{"n":"a","t":20,"show":99}]}'  at: [доля ширины, доля высоты] полотна и fov: посмотреть крупно
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'

const c = JSON.parse(process.argv[2]); fs.mkdirSync(c.out, { recursive: true }); const { page, close } = await open({ query: '?shot', width: c.w || 1600, height: c.h || 900, root: fileURLToPath(new URL('..', import.meta.url)) })
await page.waitForFunction(() => window.pic, null, { timeout: 60000 }); const fault = await page.evaluate(() => window.pic.ready.then(() => '', e => String(e.stack || e))); if (fault) { console.log('Сбой:', fault); await close(); process.exit(1) }
for (const s of c.shots) { const t0 = Date.now(); const r = await page.evaluate(s => { const p = window.pic; const H = p.head; const k = Math.tan(H.fov * Math.PI / 360); p.lookAt = s.at && H.eye.map((x, i) => x + 30 * (H.f[i] + H.r[i] * (s.at[0] * 2 - 1) * k * H.wide + H.u[i] * (1 - s.at[1] * 2) * k)); p.fov = s.fov; p.eyeAt = s.eye; p.draw(s.t ?? 20, s.show ?? 99); return [p.canvas.toDataURL('image/jpeg', 0.93), p.gl.getError()] }, s); fs.writeFileSync(path.join(c.out, s.n + '.jpg'), Buffer.from(r[0].split(',')[1], 'base64')); console.log(s.n, r[1] ? 'ошибка GL ' + r[1] : '', Date.now() - t0, 'мс') }
await close()

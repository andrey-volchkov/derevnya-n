// Кадры живых страниц (src/listy.js) без ожидания: ставит итог, свет и людей, как после ответа, и рисует нужную минуту. Сначала npx vite build.
//   node деревня/tools/list.mjs '{"god":1812,"key":"закрыть","at":[0,9,99],"w":1280,"h":720,"out":"/tmp/shots/list"}'
// at: секунды от начала страницы, 999 последняя минута перед уходом; out+ секунд ухода: "out":[1,4,8] в поле go; over: поля листа, которые надо попробовать другими, строкой на языке JS ("{ lens: 38 }")
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'
const cfg = JSON.parse(process.argv[2]); const out = cfg.out || '/tmp/shots/list'; fs.mkdirSync(out, { recursive: true })
const { page, close } = await open({ query: `?shot&god=${cfg.god}`, width: cfg.w || 1280, height: cfg.h || 720, root: fileURLToPath(new URL('../dist', import.meta.url)) }); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('консоль:', m.text().slice(0, 600)) }); page.on('pageerror', e => console.log('ошибка:', e.message))
await page.waitForFunction(() => window.app, null, { timeout: 60000 }); const fault = await page.evaluate(() => window.app.ready.then(() => '', e => String(e.stack || e))); if (fault) { console.log('Сбой:', fault); await close(); process.exit(1) }
const snap = async name => { const url = await page.evaluate(() => { const a = window.app; a.draw(); a.draw(); return a.renderer.domElement.toDataURL('image/jpeg', 0.93) }); fs.writeFileSync(`${out}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64')) }
for (const [n, over] of (cfg.tries || [cfg.over || '{}']).entries()) {
  await page.evaluate(async ([key, over]) => {
    const a = window.app; document.querySelector('#ui').hidden = false; await document.fonts.load('40px "Marck Script"', 'Май'); await document.fonts.load('40px "Marck Script"', 'May'); a.nebo.renew(); const s = a.story; s.reset(); s.answer = s.answers[key]; const list = a.page.leaf; a.page.leaf = (...q) => { const f = list.call(a.page, ...q); return f && (o => ({ ...f(o), ...(0, eval)(`(${over})`) })) }
    const p = a.page.open(a.year, key, s); a.page.leaf = list; for (const f of [...s.settle(key), ...p.swap]) f(); a.nebo.sky(1); a.nebo.light(1); a.nebo.evening = 1; window.clock = 40; a.U.uTime.value = 40; const v = (s.up ? s.up(s.answer.view) : s.answer.view).map(([x, y, z]) => new a.T.Vector3(x, z, -y)); a.page.play(v)
    window.live = sec => { for (let i = 0; i < Math.round(sec * 10); i++) { window.clock += 0.1; a.U.uTime.value = window.clock; if (a.page.on) a.page.move(0.1); s.step(0.1) } }
  }, [cfg.key, over])
  let t = 0; for (const at of cfg.at || [0, 20, 999]) { if (at === 999) await page.evaluate(() => { const p = window.app.page; for (let i = 0; i < 3000 && p.phase !== 'пауза'; i++) window.live(0.1) }); else await page.evaluate(d => window.live(d), at - t); t = at; await snap(`${cfg.key}${n || ''}-${String(at).padStart(3, '0')}`) }
  if (cfg.go) { await page.evaluate(() => window.app.page.live()); t = 0; for (const at of cfg.go) { await page.evaluate(d => window.live(d), at - t); t = at; await snap(`${cfg.key}${n || ''}-go${String(at).padStart(2, '0')}`) } await page.evaluate(() => { if (window.app.page.on) window.live(20) }) } else await page.evaluate(() => { window.app.page.live(); window.live(20) })
}
await close()

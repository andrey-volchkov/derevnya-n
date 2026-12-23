// Проверить живую страницу после npx vite build: кнопки, камеру, окна, проверку скорости.
//   node персонажи/tools/check.mjs knopki|kamera|okna|skorost
// Рисует процессор, поэтому числа скорости здесь ничего не значат, важно, что всё срабатывает. Кадры ложатся в /tmp/check.
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'

const part = process.argv[2] || 'knopki'; const out = '/tmp/check'; fs.mkdirSync(out, { recursive: true }); let bad = 0
const ok = (yes, what) => { if (!yes) bad++; console.log(yes ? 'да ' : 'НЕТ', what) }
const start = async (width, height, query = '?pr=0.5') => { const o = await open({ query, width, height, root: fileURLToPath(new URL('../dist', import.meta.url)) }); await o.page.waitForFunction(() => window.app && (window.app.error || !document.querySelector('#ui').hidden), null, { timeout: 90000 }); const error = await o.page.evaluate(() => window.app.error || ''); ok(!error, `страница открылась ${width}×${height} ${error}`); return o }
const frames = (page, n) => page.evaluate(n => new Promise(done => { const was = app.onFrame; let k = 0; app.onFrame = t => { was && was(t); if (++k >= n) { app.onFrame = was; done() } } }), n)
const shot = (page, n) => page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90 })

if (part === 'knopki') {
  const { page, close } = await start(960, 540, '?pr=0.4'); const names = await page.$$eval('#points button', l => l.map(b => b.textContent)); ok(names.join() === 'Все трое,Гриша,Дарья,Мальчишка', names.join(', '))
  for (const [i, n] of names.entries()) { await page.click(`#points button:nth-child(${i + 1})`); await page.waitForFunction(() => app.eye.glide >= 1, null, { timeout: 60000 }); await frames(page, 2); const s = await page.evaluate(i => { const e = app.eye; const m = app.folk.men[i - 1]; const p = m ? m.body.at.clone().setY(m.body.at.y + m.head.H * 0.8).project(app.camera) : null; return { note: document.querySelector('#note').textContent, dist: app.camera.position.distanceTo(e.t), p: p && [p.x, p.y], gl: app.renderer.getContext().getError() } }, i); ok(!s.gl && (!s.p || Math.hypot(...s.p) < 0.6), `${n}: в кадре, ${s.dist.toFixed(1)} м, подпись «${s.note}»`); await shot(page, `кнопка-${i}`) }
  await page.click('#modes button[data-mode=beauty]'); await frames(page, 3); ok(await page.evaluate(() => app.key === 'beauty' && app.folk.near > 1), 'режим «Красиво» включился'); await shot(page, 'красиво'); await close()
}
if (part === 'kamera') {
  const { page, close } = await start(700, 460, '?pr=0.4')
  const r = await page.evaluate(async () => {
    const e = app.eye; let inside = 0; let under = 0; let all = 0; const worst = []; for (const m of app.folk.men) for (let time = 0; time < 40; time += 4) { m.act.where(time, m.body); e.aim = o => o.set(m.body.at.x, m.body.at.y + m.head.H * 0.9, m.body.at.z); for (let a = 0; a < 6.28; a += 0.26) for (const [p, d] of [[-0.2, 3], [0.1, 1.3], [0.1, 5], [0.3, 12], [0.6, 26]]) { e.yaw = a; e.pitch = p; e.dist = d; e.aim(e.t); e.put(); const c = app.camera.position; all++; const s = app.rig.sdf(c.x, c.y, c.z); if (s < 0) { inside++; worst.push([m.who, time, a.toFixed(1), d, s.toFixed(2)].join(' ')) } if (c.y < app.land.height(c.x, c.z) + 0.3) under++ } } return { inside, under, all, worst: worst.slice(0, 5) }
  }); ok(!r.under, `под землёй ${r.under} из ${r.all}`); ok(!r.inside, `внутри построек ${r.inside} из ${r.all} ${r.worst.join('; ')}`)
  await page.click('#points button:nth-child(2)'); await frames(page, 20); const at = () => page.evaluate(() => [app.eye.gy, app.eye.gp, app.eye.gd]); const a = await at(); await page.mouse.move(450, 300); await page.mouse.down(); await page.mouse.move(600, 340, { steps: 3 }); await page.mouse.up(); await page.mouse.wheel(0, 300); await frames(page, 3); const b = await at(); ok(a[0] !== b[0] && a[1] !== b[1] && b[2] > a[2], 'мышь крутит, колесо отдаляет'); await page.focus('#view'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('+'); const c = await at(); ok(c[0] !== b[0] && c[2] < b[2], 'стрелки и плюс работают'); await close()
}
if (part === 'okna') for (const [w, h] of [[1920, 1080], [1000, 620], [390, 760]]) { const { page, close } = await start(w, h, '?pr=0.25'); await frames(page, 2); const wide = await page.evaluate(() => { const box = s => document.querySelector(s).getBoundingClientRect(); const L = box('#points'); const n = box('#note'); const t = box('#tools'); const g = box('header'); return { over: document.documentElement.scrollWidth > innerWidth || L.right > innerWidth + 1 || t.right > innerWidth + 1, hit: g.right > t.left && g.bottom > t.top, low: L.bottom <= innerHeight, note: n.bottom <= L.top + 1 } }); ok(!wide.over && !wide.hit && wide.low && wide.note, `${w}×${h}: ничего не вылезает и не налезает`); await shot(page, `окно-${w}`); await close() }
if (part === 'skorost') { const { page, close } = await start(700, 440, '?pr=0.35'); await page.click('#test'); await page.waitForSelector('#result[open]', { timeout: 100000 }); const s = await page.evaluate(() => ({ text: document.querySelector('#resultText').textContent, line: document.querySelector('#resultLine').value, back: app.folk.men.length, on: app.folk.meshes.some(m => m.visible) })); ok(/шестьдесят/.test(s.text) && !/NaN|undefined/.test(s.line + s.text), s.line); ok(s.back === 3, 'после проверки снова трое'); await shot(page, 'скорость'); await page.click('#close'); await close() }
process.exit(bad ? 1 : 0)

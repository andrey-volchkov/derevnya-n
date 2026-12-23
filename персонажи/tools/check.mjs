// Проверить живую страницу после npx vite build: кнопки, камеру, окна, проверку скорости.
//   node персонажи/tools/check.mjs knopki|kamera|shag|okna|skorost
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
  const { page, close } = await start(960, 540, '?pr=0.4'); const names = await page.$$eval('#points button', l => l.map(b => b.textContent)); ok(names.join() === 'Рядом,Поодаль,Издалека', names.join(', ')); let was = 0
  for (const [i, n] of names.entries()) { await page.click(`#points button:nth-child(${i + 1})`); await page.waitForFunction(() => app.eye.glide >= 1, null, { timeout: 60000 }); await frames(page, 12); const s = await page.evaluate(() => { const m = app.folk.men[0]; const p = m.ball.center.clone().project(app.camera); return { note: document.querySelector('#note').textContent, dist: app.camera.position.distanceTo(app.eye.t), p: [p.x, p.y], n: app.folk.triangles, gl: app.renderer.getContext().getError() } }); ok(!s.gl && Math.hypot(...s.p) < 0.6 && s.n > 100 && s.dist > was, `${n}: в кадре, ${s.dist.toFixed(1)} м, треугольников ${Math.round(s.n)}, подпись «${s.note}»`); was = s.dist; await shot(page, `кнопка-${i}`) }
  await page.click('#modes button[data-mode=beauty]'); await frames(page, 3); ok(await page.evaluate(() => app.key === 'beauty' && app.folk.near > 1), 'режим «Красиво» включился'); await shot(page, 'красиво'); await close()
}
if (part === 'kamera') {
  const { page, close } = await start(700, 460, '?pr=0.4')
  const r = await page.evaluate(async () => {
    const e = app.eye; const m = app.folk.men[0]; let inside = 0; let under = 0; let all = 0; let tight = 99; const worst = []; for (let time = 0; time < 24; time += 1.5) { app.folk.where(m, time); e.aim = o => o.copy(m.at).setY(m.at.y + 0.92); for (let a = 0; a < 6.28; a += 0.26) for (const [p, d] of [[-0.2, 3.2], [0.1, 4.4], [0.1, 9], [0.3, 16], [0.6, 34]]) { e.yaw = a; e.pitch = p; e.dist = d; e.aim(e.t); e.put(); const c = app.camera.position; all++; const s = app.rig.sdf(c.x, c.y, c.z); if (s < 0) { inside++; worst.push([time, a.toFixed(1), d, s.toFixed(2)].join(' ')) } if (c.y < app.land.height(c.x, c.z) + 0.3) under++; tight = Math.min(tight, c.distanceTo(e.t)) } } return { inside, under, all, tight, worst: worst.slice(0, 5) }
  }); ok(!r.under, `под землёй ${r.under} из ${r.all}`); ok(!r.inside, `внутри построек ${r.inside} из ${r.all} ${r.worst.join('; ')}`); ok(r.tight > 1.8, `ближе всего, у самых построек, ${r.tight.toFixed(1)} м`)
  await page.click('#points button:nth-child(1)'); await frames(page, 20); const at = () => page.evaluate(() => [app.eye.gy, app.eye.gp, app.eye.gd]); const a = await at(); await page.mouse.move(450, 300); await page.mouse.down(); await page.mouse.move(600, 340, { steps: 3 }); await page.mouse.up(); await page.mouse.wheel(0, 300); await frames(page, 3); const b = await at(); ok(a[0] !== b[0] && a[1] !== b[1] && b[2] > a[2], 'мышь крутит, колесо отдаляет'); await page.focus('#view'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('+'); const c = await at(); ok(c[0] !== b[0] && c[2] < b[2], 'стрелки и плюс работают'); for (let i = 0; i < 30; i++) await page.keyboard.press('+'); ok((await at())[2] >= 3.2, 'ближе 3,2 м не подпускает'); await close()
}
// ступни: в каждой фазе шага ни одна не висит и не проваливается, а опорная стоит на месте
if (part === 'shag') {
  const { page, close } = await start(500, 400, '?pr=0.2'); const r = await page.evaluate(() => {
    const f = app.folk; const m = f.men[0]; const h = m.head; const id = n => h.names.indexOf(n); const P = (n, t, y) => { f.where(m, t); const j = h.joints[id(n)]; return f.point(m, id(n), m.at.clone().set(j[0], y, j[2]), m.at.clone()).sub({ x: 0, y: m.at.y, z: 0 }) }; let low = 9; let high = -9; let slip = 0; let jump = 0; const e = 1 / 120; let was = null
    for (let t = 0; t < 2 * m.way.long / h.speed; t += 0.05) { const q = ['l', 'r'].map(s => [P('ball_' + s, t, 0.0), P('ball_' + s, t + e, 0.0)]); const k = q[0][0].y < q[1][0].y ? q[0] : q[1]; low = Math.min(low, k[0].y); high = Math.max(high, Math.min(k[0].y, P('foot_l', t, 0).y, P('foot_r', t, 0).y)); if (k[0].y < 0.012) slip = Math.max(slip, Math.hypot(k[1].x - k[0].x, k[1].z - k[0].z) / e) }
    for (let t = 0; t < 30; t += 1 / 60) { const now = h.names.map((n, i) => { f.where(m, t); return f.point(m, i, m.at.clone().set(...h.joints[i]), m.at.clone()) }); if (was) now.forEach((p, i) => { jump = Math.max(jump, p.distanceTo(was[i]) * 60) }); was = now }
    return { low, high, slip, jump }
  }); ok(r.low > -0.03 && r.high < 0.03, `опорная ступня от ${(r.low * 100).toFixed(1)} до ${(r.high * 100).toFixed(1)} см над землёй`); ok(r.slip < 0.8, `опорная ступня едет не быстрее ${r.slip.toFixed(2)} м/с`); ok(r.jump < 6, `самый быстрый сустав ${r.jump.toFixed(1)} м/с: рывков нет`); await close()
}
if (part === 'okna') for (const [w, h] of [[1920, 1080], [1000, 620], [390, 760]]) { const { page, close } = await start(w, h, '?pr=0.25'); await frames(page, 2); const wide = await page.evaluate(() => { const box = s => document.querySelector(s).getBoundingClientRect(); const L = box('#points'); const n = box('#note'); const t = box('#tools'); const g = box('header'); return { over: document.documentElement.scrollWidth > innerWidth || L.right > innerWidth + 1 || t.right > innerWidth + 1, hit: g.right > t.left && g.bottom > t.top, low: L.bottom <= innerHeight, note: n.bottom <= L.top + 1 } }); ok(!wide.over && !wide.hit && wide.low && wide.note, `${w}×${h}: ничего не вылезает и не налезает`); await shot(page, `окно-${w}`); await close() }
if (part === 'skorost') { const { page, close } = await start(700, 440, '?pr=0.35'); await page.click('#test'); await page.waitForSelector('#result[open]', { timeout: 100000 }); const s = await page.evaluate(() => ({ text: document.querySelector('#resultText').textContent, line: document.querySelector('#resultLine').value, back: app.folk.men.length, on: app.folk.meshes.some(m => m.visible) })); ok(/шестьдесят/.test(s.text) && !/NaN|undefined/.test(s.line + s.text), s.line); ok(s.back === 1 && s.on, 'после проверки снова один Гриша'); await shot(page, 'скорость'); await page.click('#close'); await close() }
process.exit(bad ? 1 : 0)

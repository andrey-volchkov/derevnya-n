// Живая страница с ручными часами: так снимают вопрос года и всё, что идёт по времени. Сначала npx vite build.
//   node деревня/tools/pokaz.mjs '{"w":1600,"h":900,"q":"god=1800&vybor","out":"/tmp/shots/a","acts":[["run",20.6],["shot","вопрос"],["js","a.choice.take(a.choice.list[0],true)"],["till","a.nebo.on",3],["run",3],["shot","небо"],["run",7],["shot","итог"]]}'
// mind: что зритель выбрал раньше, {"1800":"ovrag"}. run: прожить секунды без рисования; till: жить, пока условие не станет верным, не дольше стольких секунд; zhdi: стоять на месте настоящие секунды, пока условие не станет верным (год грузится); vremya: дойти до этой секунды перехода через небо; shot: кадр;
// js: выполнить над app под именем a и напечатать, что вернёт return; move, down, up, over, key, kdown, kup, click: мышь и клавиши
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'
const cfg = JSON.parse(process.argv[2]); const out = cfg.out || '/tmp/shots/pokaz'; fs.mkdirSync(out, { recursive: true })
const { page, close } = await open({ query: '?' + (cfg.q || 'god=1898'), width: cfg.w || 1280, height: cfg.h || 720, root: process.env.ROOT || fileURLToPath(new URL('../dist', import.meta.url)), ...(cfg.open || {}), init: undefined, before: undefined })
const errs = []; page.on('requestfailed', r => errs.push(`не пришёл файл: ${r.url().split('/').pop()} (${r.failure()?.errorText})`)); page.on('pageerror', e => errs.push('ошибка: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('консоль: ' + m.text()) })
if (cfg.mind) { await page.evaluate(m => localStorage.setItem('derevnya-n', JSON.stringify(m)), cfg.mind); await page.reload() }
await page.waitForFunction(() => window.app, null, { timeout: 25000 })
// как только собрались, забираем часы себе
await page.evaluate(() => { const a = window.app; window.__raf = window.requestAnimationFrame.bind(window); window.__q = []; window.requestAnimationFrame = f => { window.__q.push(f); return 1 } })
const fault = await page.evaluate(() => window.app.ready.then(() => '', e => String(e.stack || e))); if (fault) { console.log('Сбой', fault); await close(); process.exit(1) }
await page.evaluate(() => { const a = window.app; document.querySelector('#load').remove(); window.__t = performance.now(); window.__draw = a.draw; a.draw = () => {}; const keep = a.kadry.keep; a.kadry.keep = function (...v) { window.__draw(); keep.apply(this, v) }; window.__run = async (sec, dt = 1 / 30) => { const n = Math.round(sec / dt); for (let i = 0; i < n; i++) { window.__t += dt * 1000; a.meter.last = window.__t; a.U.uTime.value = window.__t / 1000; a.camera.updateMatrixWorld(); if (a.folk) for (const m of a.folk.men) a.folk.where(m, a.U.uTime.value); a.tick(dt); for (let k = 0; k < 6; k++) await Promise.resolve(); if (i % 40 === 0) await new Promise(r => setTimeout(r, 0)) } } })
await page.waitForTimeout(cfg.settle ?? 300); let at = [0, 0]
for (const [k, ...v] of cfg.acts) {
  if (k === 'run') await page.evaluate(([s, d]) => window.__run(s, d), v);
  else if (k === 'till') await page.evaluate(async ([e, most]) => { const a = window.app; for (let i = 0; i < most * 5 && !eval(e); i++) await window.__run(0.2) }, v)
  else if (k === 'vremya') await page.evaluate(async ([t]) => { const n = window.app.nebo; while (n.on && n.t < t - 0.001) await window.__run(1 / 30) }, v)
  else if (k === 'shot') { await page.evaluate(() => { window.__draw() }); await page.evaluate(() => new Promise(r => window.__raf(() => { window.__draw(); r() }))); await page.screenshot({ path: `${out}/${v[0]}.jpg`, type: 'jpeg', quality: 90, timeout: 90000 }) }
  else if (k === 'zhdi') { for (let i = 0; i < v[1] * 5 && !(await page.evaluate(s => { const a = window.app; return !!(0, eval)(`(a => ${s})`)(a) }, v[0])); i++) await page.waitForTimeout(200) }
  else if (k === 'move') { at = v; await page.mouse.move(...v); await page.evaluate(() => new Promise(r => window.__raf(() => window.__raf(r)))) }
  else if (k === 'down') await page.mouse.down();
  else if (k === 'up') await page.mouse.up();
  else if (k === 'key') await page.keyboard.press(v[0]);
  else if (k === 'kdown') await page.keyboard.down(v[0]);
  else if (k === 'kup') await page.keyboard.up(v[0]);
  else if (k === 'click') await page.click(v[0]);
  else if (k === 'js') console.log(JSON.stringify(await page.evaluate(s => { const a = window.app; return (0, eval)(`(a => { ${s} })`)(a) }, v[0])));
  else if (k === 'over') { const p = await page.evaluate(k => { const q = window.app.choice.list.find(q => q.key === k); return [q.x, q.y] }, v[0]); at = p; await page.mouse.move(...p); await page.evaluate(() => new Promise(r => window.__raf(() => window.__raf(r)))) }
}
console.log(errs.length ? errs.join('\n') : 'без ошибок'); await close()

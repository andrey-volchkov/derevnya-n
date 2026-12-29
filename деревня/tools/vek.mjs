// Весь век подряд, как его видит зритель: «Начать», фильмы, вопросы, ответы, переходы, до конца 1898 года. Сначала npx vite build.
//   node деревня/tools/vek.mjs '{"out":"/tmp/shots/vek","answers":{"1800":"ovrag","1812":"пустить"},"every":4,"w":480,"h":270}'
// answers: ключ ответа по годам, нет его: первый по списку. q и mind: начать не с начала, например "q":"god=1861&dalshe","mind":{"1800":"ovrag"}. every: кадр раз в столько секунд. Печатает, что на экране в каждом кадре, сколько секунд занял каждый кусок, и все ошибки. Проход занимает минут пять, несколько путей можно гнать рядом
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'
const cfg = JSON.parse(process.argv[2] || '{}'); const out = cfg.out || '/tmp/shots/vek'; fs.mkdirSync(out, { recursive: true }); const every = cfg.every || 4
const { page, close } = await open({ query: cfg.q ? '?' + cfg.q : '', width: cfg.w || 480, height: cfg.h || 270, root: process.env.ROOT || fileURLToPath(new URL('../dist', import.meta.url)) })
const errs = new Set(); page.on('pageerror', e => errs.add('ошибка: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.add('консоль: ' + m.text()) }); page.on('requestfailed', r => errs.add('не пришёл файл: ' + r.url().split('/').pop()))
if (cfg.mind) { await page.evaluate(m => localStorage.setItem('derevnya-n', JSON.stringify(m)), cfg.mind); await page.reload() }
await page.waitForFunction(() => window.app, null, { timeout: 25000 }); await page.evaluate(() => { window.__raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = () => 1 })
const fault = await page.evaluate(() => window.app.ready.then(() => '', e => String(e.stack || e))); if (fault) { console.log('Сбой', fault); process.exit(1) }
await page.evaluate(() => {
  const a = window.app; document.querySelector('#load')?.remove(); window.__t = performance.now(); window.__draw = a.draw; a.draw = () => {}
  // в фильме 1837 года тени считаются заново каждый кадр, без видеокарты это минуты, поэтому там шаг крупнее
  window.__run = async (sec, dt = a.kino.on && a.kino.now?.zero != null ? 0.1 : 1 / 30) => { const n = Math.round(sec / dt); for (let i = 0; i < n; i++) { window.__t += dt * 1000; a.meter.last = window.__t; a.U.uTime.value = window.__t / 1000; a.camera.updateMatrixWorld(); if (a.folk) for (const m of a.folk.men) a.folk.where(m, a.U.uTime.value); a.tick(dt); for (let k = 0; k < 6; k++) await Promise.resolve(); if (a.leap.on || i % 40 === 0) await new Promise(r => setTimeout(r, a.leap.on ? 4 : 0)) } }
  // часть показа, в которой мы сейчас
  window.__part = () => a.start?.on ? 'начало' : a.leap.on ? 'переход' : a.kino.on ? `фильм ${a.kino.i}` : a.page.on ? 'страница' : a.nebo.on ? 'небо' : a.choice.on ? 'вопрос' : a.rig.glide ? 'подлёт' : a.story?.state || 'прогулка'
})
await page.waitForTimeout(500); await page.evaluate(() => { const a = window.app; document.querySelector('#begin').hidden = true; if (a.start) a.start.go(); else document.querySelector('#next').click() })
let t = 0; let n = 0; let was = ''; let from = 0; const log = []; let calm = 0
while (t < 1500) {
  await page.evaluate(s => window.__run(s), every); t += every; if (await page.evaluate(() => window.app.leap.on)) await page.waitForTimeout(400)
  const s = await page.evaluate(() => { const a = window.app; const q = document.querySelector('#line'); const next = document.querySelector('#next'); return { god: a.year, part: window.__part(), line: a.page.on ? '' : q.textContent, asks: a.choice.on && a.choice.list.length > 0, clock: a.choice.clock, next: !next.hidden && !!a.leap.next, end: !next.hidden && !a.leap.next ? next.getAttribute('aria-label') || next.textContent : '', after: !document.querySelector('#again').hidden, geo: a.renderer.info.memory.geometries, tex: a.renderer.info.memory.textures } })
  await page.evaluate(() => { window.__draw() }); await page.screenshot({ path: `${out}/${String(n).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 86, timeout: 90000 }); const key = s.god + ' ' + s.part.replace(/ \d+/, ''); if (key !== was) { if (was) console.log(`${was}: ${t - from} с`); was = key; from = t }
  log.push(`${n} ${t} с, ${s.god} ${s.part} ${s.line}${s.end && ' кнопка: ' + s.end} [${s.geo}, ${s.tex}]`); n++
  if (s.asks && s.clock > 2.5) await page.evaluate(k => { const { choice } = window.app; choice.take(choice.list.find(q => q.key === k) || choice.list[0], true) }, cfg.answers?.[s.god])
  else if (s.after || s.part === 'прогулка') { calm++; if (s.next) { calm = 0; await page.evaluate(() => document.querySelector('#next').click()) } else if (calm > 2) break } else calm = 0
}
fs.writeFileSync(`${out}/log.txt`, log.join('\n')); console.log(`${was}: ${t - from} с`); console.log(`всего ${Math.floor(t / 60)} мин ${t % 60} с`); console.log(errs.size ? [...errs].join('\n') : 'без ошибок'); await close()

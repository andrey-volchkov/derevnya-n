// Проверка кнопки «Проверить скорость» от нажатия до строки. Сначала npx vite build, потом node сцена/tools/speed.mjs
// Отрисовка выключена, поэтому числа ненастоящие: смотрим только, что проверка доходит до конца и возвращает всё на место.
import { open } from './page.mjs'

const { page, close } = await open(); await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 170000 })
await page.evaluate(() => { const a = window.app; a.renderer.render = () => {}; a.testTime = { lap: 1.5, warm: 0.3 } })
const state = () => page.evaluate(() => { const $ = s => document.querySelector(s); return { text: $('#runText').textContent, open: $('#result').open, line: $('#resultLine').value, ui: !$('#ui').hidden, forty: window.app.forty, mode: window.app.key } })
const seen = []; await page.click('#test'); const start = Date.now(); let s
do { await page.waitForTimeout(250); s = await state(); if (s.text && s.text !== seen.at(-1)) { seen.push(s.text); console.log(s.text) } } while (!s.open && Date.now() - start < 60000)
console.log(s.line); await page.click('#close'); await page.waitForTimeout(300); const after = await state()
const ok = seen.length === 4 && s.open && !after.open && after.ui && !after.forty && after.mode === 'smooth' && (s.line.match(/кадров\/с/g) || []).length === 4
console.log(ok ? 'Проверка проходит до конца' : 'СБОЙ', JSON.stringify({ parts: seen.length, ...after, line: undefined })); await close(); process.exit(ok ? 0 : 1)

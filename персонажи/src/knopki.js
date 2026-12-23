// Кнопки: на кого смотрим, качество, проверка, сколько стоят люди.
import { T, clamp } from '../../деревня/src/core.js'
import { Folk } from './lyudi.js'

const $ = s => document.querySelector(s); const calm = matchMedia('(prefers-reduced-motion: reduce)')
export const progress = () => f => { $('#loadBar').style.setProperty('--f', f); if (f >= 0.999) $('#loadNote').textContent = 'Кладём мазки' }
export function fail (text, details = '') { $('#loadNote').textContent = text; const d = $('#loadWhy'); d.hidden = !details; d.value = details; d.onfocus = () => d.select() }
const plural = (n, one, two, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? two : many

// откуда смотреть: поворот вокруг человека (0 с юга), наклон, расстояние
const ALL = [-0.12, 0.13, 7.6]; const VIEW = { grisha: [0.34, 0.04, 2.5], darya: [0.30, 0.04, 2.9], mal: [0.5, 0.10, 2.7] }
export function buttons (app, first) {
  const ui = $('#ui'); const nav = $('#points'); const note = $('#note'); const eye = app.eye; const men = app.folk.men; const mid = app.land.height(5.9, 7.9) + 0.95; const middle = out => out.set(5.9, mid, 7.9)
  const list = [{ key: 'vse', name: 'Все трое', note: 'Тяни мышью, чтобы осмотреться. Колесо приближает.', aim: middle, view: ALL }, ...men.map(m => ({ key: m.who, name: m.name, note: m.note, aim: out => m.act.where(app.U.uTime.value, m.body) || out.set(m.body.at.x, m.body.at.y + m.head.hc[1] - 0.10 * Math.min(1, eye.gd / 4) - 0.55 * clamp((eye.gd - 2.2) / 5), m.body.at.z), view: VIEW[m.who] }))]
  const go = (o, jump) => { eye.set(o.aim, o.view, jump || calm.matches); note.textContent = o.note; nav.querySelectorAll('button').forEach(b => { if (b.dataset.key === o.key) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current') }) }
  for (const o of list) { const b = document.createElement('button'); b.type = 'button'; b.dataset.key = o.key; b.textContent = o.name; b.onclick = () => go(o); nav.append(b) } go(list.find(o => o.key === first) || list[0], true); eye.listen($('#view'), () => {})
  const paint = () => { for (const b of document.querySelectorAll('#modes button')) { const on = b.dataset.mode === app.key; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1 } }; paint()
  $('#modes').onclick = e => { const m = e.target.dataset.mode; if (m && m !== app.key) { app.setMode(m); app.tuner.reset(); app.resize(); paint() } }; $('#modes').onkeydown = e => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); const o = document.querySelector(`#modes button:not([data-mode=${app.key}])`); o.click(); o.focus() }
  let shown = 0; app.onFrame = now => { if (now - shown < 500) return; shown = now; const n = Math.round(1000 / app.meter.ms); $('#rate').textContent = `${n} ${plural(n, 'кадр', 'кадра', 'кадров')} в секунду` }
  $('#test').onclick = async () => { const b = $('#test'); b.disabled = true; const was = app.key; try { const r = await price(app, s => { b.textContent = s }); $('#resultText').textContent = r.text; $('#resultLine').value = r.line; $('#copy').textContent = 'Скопировать строку'; $('#result').showModal() } finally { b.disabled = false; b.textContent = 'Проверить скорость'; app.setMode(was); app.tuner.reset(); app.resize(); paint() } }
  $('#copy').onclick = async () => { const a = $('#resultLine'); a.select(); try { await navigator.clipboard.writeText(a.value); $('#copy').textContent = 'Скопировано' } catch { $('#copy').textContent = 'Нажми Ctrl+C' } }; $('#close').onclick = () => { $('#result').close(); $('#test').focus() }; ui.hidden = false
}

// Проверка: камера стоит, тот же двор без людей, с тремя и с целой толпой. Разница и есть цена людей.
const wait = () => new Promise(r => requestAnimationFrame(r)); const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1] || 0
export async function price (app, say, time = { warm: 700, look: 2600 }) {
  const { eye, folk, scene, cast, land } = app; const men = folk.men; const crowd = []; for (let i = 0; i < 60; i++) { const o = cast[i % 3]; const dx = 1.7 * (i % 10) - 8.5; const dy = -1.6 * Math.floor(i / 10) - 1.5; crowd.push(o.way ? { ...o, way: o.way.map(([x, y]) => [x + dx * 0.6, y + dy * 0.6]), late: i * 1.7 } : { ...o, at: [9 + dx, -7 + dy] }) }
  const big = new Folk(folk.pk, land, crowd); big.near = 1; for (const m of big.meshes) { m.visible = false; scene.add(m) } const measure = async (name, set, on) => { say(name); app.folk = set; for (const f of [folk, big]) for (const m of f.meshes) m.visible = false; set.on = on; await hold(time.warm); app.meter.log = []; app.meter.gpuLog = []; await hold(time.look); const f = median(app.meter.log); const g = median(app.meter.gpuLog); const r = { fps: f ? 1000 / f : 0, gpu: g, tri: set.on ? set.triangles : 0 }; app.meter.log = app.meter.gpuLog = null; set.on = true; return r }; const hold = async ms => { const to = performance.now() + ms; do await wait(); while (performance.now() < to) }
  app.setMode('smooth'); app.tuner.reset(); app.resize(); app.still = true; eye.set(out => out.set(5.9, land.height(5.9, 7.9) + 0.95, 7.9), [0.46, 0.16, 11], true); let none, three, many; try { none = await measure('Без людей', folk, false); three = await measure('С тремя', folk, true); many = await measure('С толпой в 60 человек', big, true) } finally { app.still = false; app.folk = folk; for (const m of big.meshes) { scene.remove(m); m.material.dispose() } }
  const n = v => Math.round(v); const ms = v => v.toFixed(1).replace('.', ','); const cost = (r, base) => r.gpu && base.gpu ? ` (${ms(r.gpu)} мс на кадр)` : ''; $('#points button').click(); const w = app.renderer.domElement.width; const h = app.renderer.domElement.height
  return { text: `Без людей ${n(none.fps)} кадров в секунду, с тремя ${n(three.fps)}, с толпой в шестьдесят ${n(many.fps)}. Для плавной картинки нужно от 30.`, line: `Люди 1898: без людей ${n(none.fps)} кадров/с${cost(none, none)}, трое ${n(three.fps)}${cost(three, none)}, шестьдесят ${n(many.fps)}${cost(many, none)}. Треугольников в людях: ${n(three.tri / 1000)} и ${n(many.tri / 1000)} тыс. Рисуем ${w}×${h}. Видеокарта: ${app.meter.name}.` }
}

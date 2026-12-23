// Кнопки: откуда смотрим, качество, проверка, сколько стоят люди.
import { clamp } from '../../деревня/src/core.js'
import { Folk } from './lyudi.js'

const $ = s => document.querySelector(s); const calm = matchMedia('(prefers-reduced-motion: reduce)')
export const progress = () => f => { $('#loadBar').style.setProperty('--f', f); if (f >= 0.999) $('#loadNote').textContent = 'Кладём мазки' }
export function fail (text, details = '') { $('#loadNote').textContent = text; const d = $('#loadWhy'); d.hidden = !details; d.value = details; d.onfocus = () => d.select() }
const plural = (n, one, two, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? two : many

export function buttons (app, first) {
  const ui = $('#ui'); const nav = $('#points'); const note = $('#note'); const eye = app.eye; const men = app.folk.men; const h = app.land.height; const level = (m, a, b) => h.call(app.land, m.at.x + a, m.at.z + b)
  // за ступенькой земли камера идёт плавно, высоту берём чуть вперёд и назад по тропе
  const follow = m => { const mid = m.sits ? 0.62 : 0.52; return out => { app.folk.where(m, app.U.uTime.value); const y = (level(m, -0.8, 0) + level(m, 0.8, 0) + level(m, 0, -0.8) + level(m, 0, 0.8)) / 4; return out.set(m.at.x + (m.aim || 0), y + m.head.H * mid + 0.10 * clamp((eye.gd - 5) / 10), m.at.z) } }
  men[0].late = 12.3 - app.U.uTime.value      // в первую секунду Гриша идёт к нам, лицом к солнцу
  const list = [{ key: 'vse', name: 'Все', view: [-1.5, 0.36, 46], aim: out => out.set(-13, h.call(app.land, -13, 11) + 1, 11), note: 'Все вместе. Выбери, к кому подойти.' }, ...men.filter(m => m.key).map(m => ({ key: m.key, name: m.name, view: m.view, aim: follow(m), dark: m.dark, note: `${m.note}. Тяни мышью, чтобы осмотреть со всех сторон, колесо приближает.` }))]
  const lamp = $('#night'); const dark = on => { app.dark = on; app.night(on); lamp.setAttribute('aria-pressed', on) }; lamp.onclick = () => dark(!app.dark)
  const go = (o, jump) => { eye.set(o.aim, o.view, jump || calm.matches); note.textContent = o.note; dark(!!o.dark); nav.querySelectorAll('button').forEach(b => { if (b.dataset.key === o.key) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current') }) }
  for (const o of list) { const b = document.createElement('button'); b.type = 'button'; b.dataset.key = o.key; b.textContent = o.name; b.onclick = () => go(o); nav.append(b) } go(list.find(o => o.key === first) || list[0], true); eye.listen($('#view'), () => {})
  const paint = () => { for (const b of document.querySelectorAll('#modes button')) { const on = b.dataset.mode === app.key; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1 } }; paint()
  $('#modes').onclick = e => { const m = e.target.dataset.mode; if (m && m !== app.key) { app.setMode(m); app.tuner.reset(); app.resize(); paint() } }; $('#modes').onkeydown = e => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); const o = document.querySelector(`#modes button:not([data-mode=${app.key}])`); o.click(); o.focus() }
  let shown = 0; app.onFrame = now => { if (now - shown < 500) return; shown = now; const n = Math.round(1000 / app.meter.ms); $('#rate').textContent = `${n} ${plural(n, 'кадр', 'кадра', 'кадров')} в секунду` }
  $('#test').onclick = async () => { const b = $('#test'); b.disabled = true; const was = app.key; try { const r = await price(app, s => { b.textContent = s }); $('#resultText').textContent = r.text; $('#resultLine').value = r.line; $('#copy').textContent = 'Скопировать строку'; $('#result').showModal() } finally { b.disabled = false; b.textContent = 'Проверить скорость'; app.setMode(was); app.tuner.reset(); app.resize(); paint() } }
  $('#copy').onclick = async () => { const a = $('#resultLine'); a.select(); try { await navigator.clipboard.writeText(a.value); $('#copy').textContent = 'Скопировано' } catch { $('#copy').textContent = 'Нажми Ctrl+C' } }; $('#close').onclick = () => { $('#result').close(); $('#test').focus() }; ui.hidden = false
}

// Проверка: камера стоит, тот же двор без людей, со всеми, кто здесь есть, и с толпой в шестьдесят. Разница и есть цена людей.
const wait = () => new Promise(r => requestAnimationFrame(r)); const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1] || 0
const MIX = [['muzhik', 'idti'], ['baba', 'idti'], ['devochka', 'idti'], ['paren', 'idti'], ['baba', 'voda'], ['malchik', 'idti'], ['starik', 'idti'], ['muzhik', 'idti'], ['devochka', 'bezhit'], ['malchik', 'bezhit']]
export async function price (app, say, time = { warm: 700, look: 2600 }) {
  const { eye, folk, scene, cast, land } = app; const crowd = Array.from({ length: 60 }, (_, i) => { const dx = 0.9 * (i % 10) - 4; const dy = -0.75 * Math.floor(i / 10) + 0.9; const [who, act] = MIX[(i * 3 + (i / 10 | 0)) % 10]; return { who, act, way: cast[0].way.map(([x, y]) => [x + dx, y + dy]), late: i * 2.3 } }); const big = new Folk(folk.pk, folk.picture, land, crowd); for (const m of big.meshes) { m.visible = false; scene.add(m) }
  const hold = async ms => { const to = performance.now() + ms; do await wait(); while (performance.now() < to) }
  const measure = async (name, set, on) => { say(name); app.folk = set; for (const f of [folk, big]) for (const m of f.meshes) m.visible = false; set.on = on; await hold(time.warm); app.meter.log = []; app.meter.gpuLog = []; await hold(time.look); const f = median(app.meter.log); const r = { fps: f ? 1000 / f : 0, gpu: median(app.meter.gpuLog), tri: on ? set.triangles : 0 }; app.meter.log = app.meter.gpuLog = null; set.on = true; return r }
  app.night(false); app.setMode('smooth'); app.tuner.reset(); app.resize(); app.still = true; eye.set(out => out.set(1.5, land.height(1.5, 9.5) + 0.95, 9.5), [0.30, 0.16, 13], true); let none, few, many; try { none = await measure('Без людей', folk, false); few = await measure('Со всеми жителями', folk, true); many = await measure('С толпой в 60 человек', big, true) } finally { app.still = false; app.folk = folk; big.dispose() }
  const n = v => Math.round(v); const cost = r => r.gpu ? ` (${r.gpu.toFixed(1).replace('.', ',')} мс на кадр)` : ''; $('#points button').click(); const { width: w, height: h } = app.renderer.domElement
  return { text: `Без людей ${n(none.fps)} кадров в секунду, с жителями двора ${n(few.fps)}, с толпой в шестьдесят ${n(many.fps)}. Для плавной картинки нужно от 30.`, line: `Люди 1898, новые движения: без людей ${n(none.fps)} кадров/с${cost(none)}, ${folk.men.length} человек ${n(few.fps)}${cost(few)}, шестьдесят ${n(many.fps)}${cost(many)}. Треугольников в людях: ${n(few.tri / 1000)} и ${n(many.tri / 1000)} тыс. Рисуем ${w}×${h}. Видеокарта: ${app.meter.name}.` }
}

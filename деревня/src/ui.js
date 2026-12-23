// Кнопки поверх сцены: точки обзора, режимы, проверка скорости.
import { POINTS } from './camera.js'
import { flight, summary } from './speed.js'
import { sound } from './sound.js'
import { QUESTIONS } from './questions.js'

const $ = s => document.querySelector(s); const calm = matchMedia('(prefers-reduced-motion: reduce)')
const NS = 'http://www.w3.org/2000/svg'; const PETALS = 12

// солнце с наличника: двенадцать лепестков, прибывают вместе с загрузкой
export function progress () {
  const g = $('#sun'); const list = []; const half = k => Math.PI * (0.5 + k) / PETALS
  for (let i = 0; i < PETALS; i++) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M0 -20C9 -40 9 -62 0 -84C-9 -62 -9 -40 0 -20Z'); p.setAttribute('transform', `rotate(${half(i) * 180 / Math.PI - 90})`); g.append(p); list.push(p) }
  const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', 11); c.setAttribute('cy', -2); g.append(c)
  return f => { list.forEach((p, i) => p.classList.toggle('on', f * PETALS > i + 0.4)); if (f >= 0.999) $('#loadNote').textContent = 'Кладём мазки' }
}

const plural = (n, one, two, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? two : many

export function fail (text, details = '') { $('#loadNote').textContent = text; const d = $('#loadWhy'); d.hidden = !details; d.value = details; d.onfocus = () => d.select() }

// вопрос года: кнопка под годами, а пока он задан, всё лишнее с экрана уходит. Начать сразу: ?god=1898&vybor
function question (app, touched) {
  const ask = $('#askOn'); const line = $('#line'); const again = $('#again'); ask.textContent = QUESTIONS[app.year].name; ask.hidden = false
  app.stage = (state, words = '') => { document.body.classList.toggle('asking', state === 'ask'); $('#ask').hidden = state === 'free'; $('#hint').classList.add('gone'); ask.hidden = state === 'ask'; again.hidden = state !== 'after'; again.textContent = words; if (state !== 'ask') line.textContent = '' }
  const begin = back => { touched(); $('#view').focus({ preventScroll: true }); app.story.begin(back) }; ask.onclick = () => begin(false); again.onclick = () => begin(true)
  addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('asking')) app.story.end() }); if (new URLSearchParams(location.search).has('vybor')) setTimeout(() => begin(false), 1800)
}

export function start (app, rig, first) {
  app.calm = calm.matches; calm.addEventListener('change', () => { app.calm = calm.matches });
  const ui = $('#ui'); const points = $('#points'); const mark = key => points.querySelectorAll('button').forEach(b => { if (b.dataset.point === key) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current') })
  for (const [key, p] of Object.entries(POINTS)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.point = key; b.textContent = p.name; b.onclick = () => { rig.go(key, calm.matches); mark(key) }; points.append(b) } mark(first)
  // годы: ссылка ведёт в то же место деревни, если мы на точке обзора
  const years = $('#years'); for (const y of app.years) { const a = document.createElement('a'); a.textContent = y; const to = () => { const p = points.querySelector('[aria-current]'); a.href = `?god=${y}${p ? '&t=' + p.dataset.point : ''}` }; to(); a.onpointerdown = a.onfocus = a.onmouseenter = to; if (y === app.year) a.setAttribute('aria-current', 'page'); years.append(a) }
  const hint = $('#hint'); const touched = () => { hint.classList.add('gone'); mark(null); app.story?.touched() }; if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Веди пальцем, чтобы осмотреться. Двумя пальцами приближай и двигай.'; rig.listen($('#view'), touched)
  if (app.story) question(app, touched)

  const paint = () => { for (const b of document.querySelectorAll('#modes button')) { const on = b.dataset.mode === app.key; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1 } }
  $('#modes').onclick = e => { const m = e.target.dataset.mode; if (m && m !== app.key) { app.setMode(m); app.tuner.reset(); app.resize(); paint() } }
  $('#modes').onkeydown = e => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); const o = document.querySelector(`#modes button:not([data-mode=${app.key}])`); o.click(); o.focus() }
  paint(); let shown = 0; app.onFrame = now => { if (now - shown < 500) return; shown = now; const n = Math.round(1000 / app.meter.ms); $('#rate').textContent = `${n} ${plural(n, 'кадр', 'кадра', 'кадров')} в секунду` }

  sound(app)

  // проверка скорости
  const run = $('#run'); let stop = false; $('#runStop').onclick = () => { stop = true }
  $('#test').onclick = async () => {
    const p = rig.pos.clone(); const t = rig.target().clone(); const parts = app.meter.ext ? 3 : 2; stop = false; ui.hidden = true; run.hidden = false; $('#runStop').focus()
    const res = await flight(app, { stopped: () => stop, stage: (i, mode, f) => { $('#runText').textContent = `Проверка ${i + 1} из ${parts}: ${{ smooth: 'плавно', beauty: 'красиво', cost: 'что сколько стоит' }[mode]}`; $('#runBar i').style.transform = `scaleX(${(i + f) / parts})` } })
    run.hidden = true; ui.hidden = false; rig.put(p, t); paint(); if (!res) { $('#test').focus(); return }
    const cell = r => `<td>${Math.round(r.fps)} <small>(${Math.round(r.low)})</small></td>`; $('#resultBody').innerHTML = ['smooth', 'beauty'].map(m => `<tr><th scope="row">${m === 'smooth' ? 'Плавно' : 'Красиво'}</th>${res.filter(r => r.mode === m).map(cell).join('')}</tr>`).join('')
    $('#resultLine').value = summary(res, app); $('#copy').textContent = 'Скопировать строку'; $('#result').showModal()
  }
  $('#copy').onclick = async () => { const a = $('#resultLine'); a.select(); try { await navigator.clipboard.writeText(a.value); $('#copy').textContent = 'Скопировано' } catch { $('#copy').textContent = 'Нажми Ctrl+C' } }
  $('#close').onclick = () => { $('#result').close(); $('#test').focus() }
  ui.hidden = false; setTimeout(() => hint.classList.add('gone'), 14000)
}

// Кнопки поверх сцены: точки обзора, годы, звук, вопрос года, проверка скорости.
import { flight, summary } from './speed.js'
import { sound } from './sound.js'
import { QUESTIONS } from './questions.js'
import { coat, paint, font, share } from './kraska.js'

const $ = s => document.querySelector(s); const calm = matchMedia('(prefers-reduced-motion: reduce)')
const WORDS = { '#askBack': 'Показать все места', '#begin': 'Начать', '#skip': 'Пропустить', '#soundWho': 'Откуда звуки', '#soundOn': 'Звук', '#test': 'Скорость', '#runStop': 'Остановить', '#copy': 'Скопировать строку', '#close': 'Закрыть', '#whoClose': 'Закрыть', '#soundMine': 'Моя музыка', '#minePick': 'Выбрать файлы', '#mineClear': 'Убрать все', '#mineClose': 'Закрыть' }

// заставка: год закрашивается вместе с загрузкой. dark: небо у этого года тёмное, пишем светлым
// first: фильм начинается с чёрного экрана, на нём только название
export function opening (year, line, dark, first) { document.body.classList.toggle('dark', dark); document.body.classList.toggle('tma', !!first); coat($('#loadYear'), first ? 'Деревня N' : String(year)); const under = $('#loadLine'); under.textContent = first ? '' : line; font().then(() => under.style.setProperty('--line', share(line))); $('#year').textContent = year }
export const progress = () => f => { paint($('#loadYear'), f); if (f >= 0.999) $('#loadNote').textContent = 'Кладём мазки' }

const plural = (n, one, two, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? two : many

export function fail (text, details = '') { $('#loadNote').textContent = text; const d = $('#loadWhy'); d.hidden = !details; d.value = details; d.onfocus = () => d.select() }

// вопрос года: кнопка под годами, а пока он задан, всё лишнее с экрана уходит. Начать сразу: ?god=1898&vybor
function question (app, touched) {
  const ask = $('#askOn'); const line = $('#line'); const again = $('#again'); const next = $('#next'); const now = $('#askNow')
  app.stage = (state, words = '') => { if (state === 'free') app.chant?.('out', 2); if (state === 'after') { app.answered = true; app.rest?.(true) } if (state === 'ask') app.rest?.(false); document.body.classList.toggle('asking', state === 'ask'); $('#ask').hidden = state === 'free'; $('#hint').classList.add('gone'); now.hidden = state === 'ask' || !app.story || app.answered || !app.kino.has(); ask.hidden = !app.story || state === 'ask' || !now.hidden; again.hidden = state !== 'after'; if (state === 'after') app.leap.ready(); next.hidden = state === 'ask' || !(app.answered || !app.story); if (words) coat(again, words); if (state !== 'ask') line.textContent = '' }
  const begin = back => { touched(); $('#view').focus({ preventScroll: true }); app.story.begin(back) }; ask.onclick = now.onclick = () => begin(false); again.onclick = () => begin(true); next.onclick = () => { $('#view').focus({ preventScroll: true }); if (app.leap.next) app.leap.go(app.leap.next); else location.assign(`?god=${app.years[0]}`) }
  // всё, что на странице своё у каждого года
  app.renew = () => { now.hidden = !app.story || !app.kino.has(); ask.hidden = !app.story || !now.hidden; if (app.story) { coat(ask, QUESTIONS[app.year].name); coat(now, QUESTIONS[app.year].ask || QUESTIONS[app.year].name) } again.hidden = true; const y = app.leap.next; next.hidden = !!app.story; coat(next, y ? `Дальше, ${y} год` : `С начала, ${app.years[0]} год`); if (!app.story) app.leap.ready() }; app.renew()
  addEventListener('keydown', e => { if (e.key === 'Escape' && (app.playing() || app.kino.on)) (app.playing() || app.kino).skip(); else if (e.key === 'Escape' && document.body.classList.contains('asking')) app.story?.end() }); if (app.story && new URLSearchParams(location.search).has('vybor')) setTimeout(() => begin(false), 1800)
}

export function start (app, rig, first) {
  for (const [id, text] of Object.entries(WORDS)) coat($(id), text)
  app.calm = calm.matches; calm.addEventListener('change', () => { app.calm = calm.matches });
  // кадры года внизу: названия и стрелки. Стрелки на клавиатуре делают то же
  const ui = $('#ui'); const points = $('#points'); const mark = key => points.querySelectorAll('button').forEach(b => { if (b.dataset.point && b.dataset.point === key) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current') }); app.kadry.mark = mark
  const row = () => { const make = (text, act, more = {}) => { const b = Object.assign(document.createElement('button'), { type: 'button' }); coat(b, text); b.onclick = () => { touched(); act() }; for (const [k, v] of Object.entries(more)) b.setAttribute(k, v); return b }; points.replaceChildren(make('‹', () => app.kadry.step(-1), { 'aria-label': 'Прошлый кадр', class: 'coat turn' }), ...app.kadry.list.map(([key, name]) => make(name, () => app.kadry.go(key), { 'data-point': key })), make('›', () => app.kadry.step(1), { 'aria-label': 'Следующий кадр', class: 'coat turn' })); mark(app.kadry.key) }
  // другие годы: если мы на точке обзора, ссылка ведёт на то же место. С пруда начинается любой год, поэтому там сначала вход
  const years = $('#years'); const list = () => { years.replaceChildren(); for (const y of app.years) { if (y === app.year) continue; const a = coat(document.createElement('a'), String(y)); a.setAttribute('aria-label', `${y} год`); const to = () => { const p = points.querySelector('[aria-current]')?.dataset.point; a.href = `?god=${y}${p && p !== 'prud' ? '&t=' + p : ''}` }; to(); a.onpointerdown = a.onfocus = a.onmouseenter = to; years.append(a) } }; list()
  const hint = $('#hint'); const touched = () => { if (app.kino.on || app.playing() || app.entry?.wait) return; hint.classList.add('gone'); app.entry?.leave(true); app.nebo.hurry(); app.leap.hurry() }; if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Веди пальцем, чтобы оглядеться. Названия внизу меняют кадр.'; rig.listen($('#view'), touched); app.kadry.key = first; row()
  // клавиши: влево и вправо меняют кадр, вверх и вниз и буквы поворачивают голову, плюс и минус приближают
  const HEAD = { ArrowUp: [0, 1], ArrowDown: [0, -1], KeyW: [0, 1], KeyS: [0, -1], KeyA: [1, 0], KeyD: [-1, 0] }; const roam = () => !(app.kino.on || app.playing() || app.entry || app.leap.on || app.nebo.on || rig.glide || document.body.classList.contains('asking'))
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, dialog')) return; const by = { ArrowLeft: -1, ArrowRight: 1 }[e.code]; const near = { Equal: 0.9, NumpadAdd: 0.9, Minus: 1.1, NumpadSubtract: 1.1 }[e.code]; if (by && roam()) { touched(); app.kadry.step(by) } else if (HEAD[e.code]) { const [x, y] = HEAD[e.code]; rig.turn(x * innerHeight * 0.05, y * innerHeight * 0.05) } else if (near) rig.zoom(near); else return; e.preventDefault() })
  question(app, touched)
  // пришли в новый год своим ходом: адрес, угол с годом и список лет уже его
  app.arrived = (place, film) => { $('#year').textContent = app.year; const at = new URLSearchParams(location.search); at.set('god', app.year); at.delete('t'); at.delete('vybor'); at.delete('dalshe'); at.delete('proba'); history.replaceState(null, '', '?' + at); list(); row(); app.renew(); if (!film) app.kadry.go(place || 'prud', true); if (!film) app.signed() }
  // год и название в углу пишутся краской
  app.signed = () => { const { classList } = document.body; if (!app.calm) { classList.add('signing'); $('#name').addEventListener('animationend', () => classList.remove('signing'), { once: true }) } }
  // подсказка ждёт конца входа
  const tip = () => setTimeout(() => hint.classList.add('gone'), 12000); $('#skip').onclick = () => (app.playing() || app.kino).skip()
  // живая страница: нажал на картину, пробел или стрелку, следующая фраза приходит сразу
  $('#view').addEventListener('click', () => app.playing()?.hurry()); addEventListener('keydown', e => { if (!app.playing() || e.repeat || !['Space', 'Enter', 'ArrowRight', 'ArrowDown'].includes(e.code) || e.target.closest?.('button, a, input')) return; e.preventDefault(); app.playing().hurry() })
  if (app.start) { app.kadry.leave(); hint.classList.add('gone'); app.start.fetch(); const go = $('#begin'); go.hidden = false; go.focus({ preventScroll: true }); go.onclick = () => { go.hidden = true; $('#view').focus({ preventScroll: true }); app.start.go(); if (app.zvuk && !app.zvuk.on) $('#soundOn').click() } } else if (app.entry?.wait) { app.kadry.leave(); hint.classList.add('gone'); const go = $('#begin'); go.hidden = false; go.onclick = () => { go.hidden = true; if (app.zvuk && !app.zvuk.on) $('#soundOn').click(); app.entry.leave(false); app.kino.start({ cold: true }) } } else if (app.entry) { app.kadry.leave(); app.entry.then = () => { tip(); app.kadry.go(first) } } else tip()

  let shown = 0; app.onFrame = now => { if (now - shown < 500) return; shown = now; const n = Math.round(1000 / app.meter.ms); $('#rate').textContent = n }

  sound(app)

  // проверка скорости
  const run = $('#run'); let stop = false; $('#runStop').onclick = () => { stop = true }
  $('#test').onclick = async () => {
    const p = rig.pos.clone(); const t = rig.target().clone(); stop = false; ui.hidden = true; run.hidden = false; $('#runStop').focus()
    const res = await flight(app, { stopped: () => stop, stage: (i, f) => { const text = $('#runText'); coat(text, ['Облетаем деревню', 'Смотрим, что сколько стоит'][i]); paint(text, f) } })
    run.hidden = true; ui.hidden = false; rig.put(p, t); app.kadry.key = null; if (!res) { $('#test').focus(); return }
    const n = Math.round(res.fps); $('#resultFps').textContent = n; $('#resultWord').textContent = `${plural(n, 'кадр', 'кадра', 'кадров')} в секунду`; $('#resultLow').textContent = Math.round(res.low)
    $('#resultLine').value = summary(res, app); coat($('#copy'), WORDS['#copy']); $('#result').showModal()
  }
  $('#copy').onclick = async () => { const a = $('#resultLine'); a.select(); try { await navigator.clipboard.writeText(a.value); coat($('#copy'), 'Скопировано') } catch { coat($('#copy'), 'Нажми Ctrl+C') } }
  $('#close').onclick = () => { $('#result').close(); $('#test').focus() }
  ui.hidden = false
}

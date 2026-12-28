// Страница пробы: места те же, что в сцене (POINTS в camera.js), только вместо живой картинки кадр.
import { Zvuk } from './zvuk.js'

const $ = s => document.querySelector(s); const SVG = 'http://www.w3.org/2000/svg'; const GOD = 1898
const POINTS = {
  dvor: ['Двор у избы', 18.5, -32, 12, -25], prud: ['Через пруд', -6, -165, 15, 17], doroga: ['Большая дорога', 74, -112, 3.4, 1],
  holm: ['Церковный холм', -15, 88, 13, 157], dub: ['Старый дуб', -29.5, 8, 4.5, 50], verh: ['С высоты', -60, -116, 58, 30]
}
const zvuk = window.zvuk = new Zvuk('./'); const me = { x: 18.5, y: -32, h: 12, az: -25 }; let ride = null; let shown = 'dvor'
const calm = matchMedia('(prefers-reduced-motion: reduce)'); const ease = t => t * t * t * (t * (t * 6 - 15) + 10)

// ---------------------------------------------------------------- картинка
let top = $('#a'); let under = $('#b'); top.classList.add('on')
function picture (key) { if (key === shown) return; shown = key; under.src = `foto/${key}.jpg`; const [n, o] = [under, top]; const swap = () => { if (shown !== key) return; n.classList.add('on'); o.classList.remove('on') }; [top, under] = [n, o]; n.decode().then(swap, swap) }

// ---------------------------------------------------------------- карта: y на север, поэтому знак меняется
const map = $('#map'); const plan = JSON.parse($('#plan').textContent); const line = p => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${-y}`).join('')
const draw = (tag, attrs, text) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; map.append(e); return e }
draw('path', { class: 'pond', d: line(plan.pond) + 'Z' }); draw('path', { class: 'road', d: line(plan.road) }); for (const t of plan.tracks) draw('path', { class: 'track', d: line(t) })
for (const [x, y, a] of plan.houses) draw('rect', { class: 'house', x: -5, y: -3.6, width: 10, height: 7.2, transform: `translate(${x} ${-y}) rotate(${-a * 57.3})` })
draw('path', { class: 'mark', d: 'M-34 -96h14v-12l-7 -9l-7 9z' }); for (const [x, y] of [[-66, 83], [-88, 108]]) draw('path', { class: 'mark', d: `M${x - 9} ${-y - 9}l18 18m0 -18l-18 18`, style: 'stroke:#f6eedd;stroke-width:3.5' })
for (const [x, y, t] of [[-24, 122, 'Церковь'], [-176, 92, 'Мельницы'], [120, -70, 'Кузница'], [-55, -100, 'Пруд']]) draw('text', { x, y: -y }, t)
const dots = {}; for (const [k, [name, x, y]] of Object.entries(POINTS)) { dots[k] = draw('circle', { class: 'place', cx: x, cy: -y, r: 6 }); dots[k].append(Object.assign(document.createElementNS(SVG, 'title'), { textContent: name })) }
const dot = draw('circle', { class: 'me', r: 9.5 })
const nearest = () => Object.keys(POINTS).filter(k => k !== 'verh').reduce((a, k) => Math.hypot(POINTS[k][1] - me.x, POINTS[k][2] - me.y) < Math.hypot(POINTS[a][1] - me.x, POINTS[a][2] - me.y) ? k : a)
function walk (x, y) { ride = null; me.x = Math.min(185, Math.max(-198, x)); me.y = Math.min(225, Math.max(-190, y)); me.h = 2; me.az = 0; mark(null); picture(nearest()) }
const spot = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(map.getScreenCTM().inverse()); return [p.x, -p.y] }
map.addEventListener('pointerdown', e => { const [x, y] = spot(e); const k = Object.keys(POINTS).find(k => Math.hypot(POINTS[k][1] - x, POINTS[k][2] - y) < 9); map.focus({ preventScroll: true }); if (k && Math.hypot(me.x - x, me.y - y) > 14) { go(k); return } map.setPointerCapture(e.pointerId); walk(x, y) })
map.addEventListener('pointermove', e => { if (map.hasPointerCapture(e.pointerId)) walk(...spot(e)) })
map.addEventListener('keydown', e => { const d = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (d) { e.preventDefault(); walk(me.x + d[0] * 7, me.y + d[1] * 7) } })

// ---------------------------------------------------------------- места: едем, как камера в сцене, а не прыгаем
const nav = $('#points'); const mark = key => nav.querySelectorAll('button').forEach(b => { if (b.dataset.k === key) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current') })
for (const [k, [name]] of Object.entries(POINTS)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = name; b.onclick = () => go(k); nav.append(b) } mark('dvor')
function go (k) { const [, x, y, h, az] = POINTS[k]; const from = { ...me }; const d = Math.hypot(x - me.x, y - me.y); mark(k); picture(k); ride = { t: performance.now(), len: Math.min(6.5, Math.max(1.6, 1.4 + d / 42)) * (calm.matches ? 0.4 : 1) * 1000, from, to: { x, y, h, turn: ((az - me.az) % 360 + 540) % 360 - 180 }, arc: Math.min(18, d / 9) } }
const frame = now => {
  if (ride) { const k = Math.min(1, (now - ride.t) / ride.len); const e = ease(k); const { from: a, to: b } = ride; me.x = a.x + (b.x - a.x) * e; me.y = a.y + (b.y - a.y) * e; me.h = a.h + (b.h - a.h) * e + ride.arc * 4 * e * (1 - e); me.az = a.az + b.turn * e; if (k === 1) ride = null }
  dot.setAttribute('cx', me.x); dot.setAttribute('cy', -me.y); zvuk.hear(me.x, me.y, me.h, me.az); requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

// ---------------------------------------------------------------- что слышно
const heard = $('#heard'); const rows = new Map()
function row (name) { const li = document.createElement('li'); const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', 'true'); b.onclick = () => { const off = !zvuk.off.has(name); zvuk.mute(name, off); b.setAttribute('aria-pressed', String(!off)) }; li.append(b); rows.set(name, li); return li }
setInterval(() => {
  // только то, что здесь слышнее всего, иначе список длиннее самой деревни; убранное остаётся, чтобы его можно было вернуть
  if (!zvuk.on) return; let last = null; const all = zvuk.now(); const loud = [...all].sort((a, b) => b[1].near - a[1].near).map(q => q[0])
  for (const [name, { near, live }] of all) { const li = rows.get(name) || row(name); const keep = zvuk.off.has(name) || li.contains(document.activeElement) || (near > 0.028 && loud.indexOf(name) < (li.isConnected ? 11 : 9)); if (!keep) { li.remove(); continue } last ? last.nextSibling !== li && last.after(li) : heard.firstChild !== li && heard.prepend(li); last = li; li.classList.toggle('live', live && !zvuk.off.has(name)) }
}, 200)

// ---------------------------------------------------------------- включение, громкость, источники
const LICENSE = { CC0: 'https://creativecommons.org/publicdomain/zero/1.0/deed.ru', 'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/deed.ru', 'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/deed.ru' }
const go1 = $('#go'); const note = $('#note')
go1.onclick = async () => {
  go1.disabled = true; note.textContent = 'Загружаем звуки'
  const open = () => { if ($('#begin').hidden) return; $('#begin').hidden = true; for (const s of ['#tools', '#side', '#points']) $(s).hidden = false }
  try { await zvuk.start(GOD, f => { note.textContent = `Загружаем звуки: ${Math.round(f * 100)}%`; if (f > 0.25) open() }); open(); if (zvuk.lost.length) console.warn('Не загрузились:', zvuk.lost.join(', ')) } catch (e) { console.error(e); note.textContent = 'Звук не включился. Обнови страницу и нажми ещё раз.'; go1.disabled = false }
}
$('#power').onclick = e => { if (zvuk.on) { zvuk.stop(); e.target.textContent = 'Включить звук' } else { zvuk.start(GOD); e.target.textContent = 'Выключить звук' } }
$('#volume').oninput = e => zvuk.setVolume(+e.target.value)
$('#credits').onclick = async () => {
  const list = $('#whoList'); if (!list.children.length) { const seen = new Map(); for (const r of await (await fetch('istochniki.json')).json()) for (const [by, url, terms] of r.from) seen.set(url, [by, terms]); for (const [url, [by, terms]] of seen) { const li = document.createElement('li'); const a = document.createElement('a'); a.href = url; a.textContent = by; a.target = '_blank'; a.rel = 'noopener'; const t = LICENSE[terms] ? Object.assign(document.createElement('a'), { href: LICENSE[terms], textContent: terms, target: '_blank', rel: 'noopener' }) : terms; li.append(a, ', ', t); list.append(li) } const li = document.createElement('li'); li.textContent = 'Ветер, листва, бубенцы, шум колёс и взмах мельничных крыльев сделаны кодом.'; list.append(li) }
  $('#who').showModal()
}
$('#whoClose').onclick = () => $('#who').close()

// Звук деревни: сам модуль и записи делает сфера «Звук» (папка ../звук), здесь кнопка, громкость и место, откуда слушаем.
import { T } from './core.js'
import { Zvuk } from '../../звук/zvuk.js'
import { Muzyka, PIECES } from '../../звук/muzyka.js'
import { coat, paint } from './kraska.js'
import { PEOPLE } from './people.js'

const $ = s => document.querySelector(s); const LICENSE = { CC0: 'https://creativecommons.org/publicdomain/zero/1.0/deed.ru', 'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/deed.ru', 'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/deed.ru' }
const link = (href, text) => Object.assign(document.createElement('a'), { href, textContent: text, target: '_blank', rel: 'noopener' })

const SONGS = { 1800: 'nachalo', 1812: 'plennye', 1837: 'kizhe-1', 1898: 'snop' }      // музыка внутри года, ключи PIECES в muzyka.js
const PARTS = { 1837: ['kizhe-2', 'kizhe-3'], 1898: ['groza-1898'] }                                       // у фильма этого года музыка меняется по ходу
const after = year => `posle-${year}`                                                // и после ответа, когда зритель просто смотрит на деревню

export function sound (app) {
  const on = $('#soundOn'); const volume = $('#volume'); const who = $('#soundWho'); const mine = $('#soundMine'); const v = new T.Vector3(); const has = year => __SOUNDS__.includes(year)
  // у каждого года свои звуки. Возы и пахарь звучат там, где едут
  const make = (year, context = null) => { if (!has(year)) return null; const at = PEOPLE[year]?.find(o => o.act === 'chitaet')?.at; const z = new Zvuk('zvuk/', { context, places: at ? { chitaet: [[...at, 1.2]] } : {} }); z.onPath = s => s.id === 'pahar' ? app.plough?.voice(0) : s.id === 'plennye' ? app.teams?.tramp(s.i || 0) : app.teams?.voice(s.i || 0, s.id === 'brichka'); return z }
  app.zvuk = make(app.year); $('#sound').hidden = !app.zvuk
  // слушаем оттуда, где камера: стороны света и метры как на карте
  // а пока камера смотрит в небо, над тем местом, где идёт дело (nebo.js)
  // пока играет музыка зрителя, в поле не запевают: две песни сразу мешают друг другу
  const hush = z => { if (!tune.now) return; const s = z.list.find(q => q.id === 'pesnya'); if (s) s.next = Math.max(s.next, z.ctx.currentTime + 4) }
  app.hear = () => { const { zvuk } = app; const reader = app.folk?.men.find(m => m.who === 'babushka'); if (reader) reader.tiho = !(zvuk?.on && zvuk.list.some(s => s.kind === 'rasskaz' && s.src)); if (!zvuk?.on) return; hush(zvuk); if (app.nebo.ear) return zvuk.hear(...app.nebo.ear); const p = app.camera.position; app.camera.getWorldDirection(v); zvuk.hear(p.x, -p.z, p.y - Math.max(app.land.height(p.x, p.z), app.land.water), Math.atan2(v.x, -v.z) * 180 / Math.PI) }
  app.sound = {
    /** записи следующего года везём заранее, если звук включён */
    async fetch (year) { if (!app.zvuk?.on || !has(year)) return; try { const { sounds } = await (await fetch(`zvuk/${year}.json`)).json(); const first = s => ['perehod', 'pushka', 'raskat', 'zhuravli', 'metel', 'sad', 'voz', 'poezd-mimo'].includes(s.id) ? 0 : 1; for (const f of new Set(sounds.sort((a, b) => first(a) - first(b)).flatMap(s => s.files))) await (await fetch(`zvuk/sounds/${f}.mp3`)).arrayBuffer() } catch {} },
    /** уходим в другой год (perehod.js): старый стихает, новый начинается ещё в небе, с ветра */
    turn (year) { const old = app.zvuk; const z = app.zvuk = make(year, old?.ctx || null); if (z) { z.volume = +volume.value; z.scene('perehod'); if (old?.on) z.start(year).catch(e => console.error(e)) } old?.leave(old.on ? 5 : 0); $('#sound').hidden = !z; show() }
  }
  // музыка между годами (звук/muzyka.js): записи зрителя, вместе со звуком включается и выключается. Зовёт её переход (perehod.js)
  const tune = app.tune = new Muzyka(); const next = () => { const y = app.leap?.next; if (y) tune.prepare(`${app.year}-${y}`); for (const k of [SONGS[app.year], ...PARTS[app.year] || [], after(app.year)]) if (PIECES[k]) tune.prepare(k) }; tune.open().then(next).catch(e => console.warn('Записи зрителя не открылись:', e.message))
  app.music = (year, step) => { if (step === 'in') { if (app.zvuk?.on) tune.play(`${app.year}-${year}`, app.zvuk.ctx, +volume.value); return } if (tune.now?.p.where) return; if (step === 'down') tune.down(); if (step === 'out') { tune.out(5); next() } }      // в году уже играет своя музыка: переходу её не гасить
  // музыка внутри года (SONGS): 'in' вступает, вернёт false, если записи нет или звук выключен; 'down' отступает; 'out' стихает за more секунд. Музыку перехода не трогает
  // 'in' с делом в more зовёт вопрос года: музыка под ним тише, дело на случай, когда она кончилась. Если она уже идёт с фильма, то идёт дальше. key: другая музыка года, например posle-1898
  app.chant = (step, more, key = SONGS[app.year]) => {
    if (step === 'in') { if (!PIECES[key] || !app.zvuk?.on) return false; if (tune.now?.key === key && !tune.now.trial) tune.now.on = more || tune.now.on; else if (!tune.play(key, app.zvuk.ctx, +volume.value, more)) return false; if (more && key === SONGS[app.year]) tune.down(); return true }
    if (!tune.now?.p.where || tune.now.trial) return; if (step === 'down') tune.down(); else { tune.out(more ?? 1); next() }
  }
  // ответ показан: вступает музыка после ответа. Задают вопрос снова: стихает
  app.rest = on => { if (app.story?.shot?.live) return; if (on) app.chant('in', undefined, after(app.year)); else if (tune.now?.key === after(app.year) && !tune.now.trial) app.chant('out', 2) }
  const when = ([key, p]) => +(p.where || key).match(/\d{4}/)[0] + (p.where ? 0 : 0.5)      // по годам: сначала песня года, потом переход из него
  const list = (playing = null) => {
    $('#mineList').replaceChildren(...Object.entries(PIECES).sort((a, b) => when(a) - when(b)).map(([key, p]) => { const li = document.createElement('li'); const [a, b] = key.split('-'); li.append(`${p.where || `Из ${a} в ${b}`}: ${p.name}`)
      if (!tune.has(key)) li.append(Object.assign(document.createElement('i'), { textContent: 'нет записи' })); else { const go = coat(document.createElement('button'), playing === key ? 'Хватит' : 'Послушать'); go.type = 'button'; go.onclick = () => { if (playing === key) { tune.out(0.4); list(); return } tune.show(key, app.zvuk?.ctx, +volume.value, () => { if (!tune.now) list() }); list(key) }; li.append(go) } return li })); $('#mineClear').hidden = !Object.keys(tune.files).length
  }
  mine.onclick = () => { list(); $('#mineNote').textContent = ''; $('#mine').showModal(); $('#mine').focus() }; $('#minePick').onclick = () => $('#mineFiles').click(); $('#mineClose').onclick = () => $('#mine').close(); $('#mine').onclose = () => { if (tune.now?.trial) tune.out(0.6); next() }
  $('#mineFiles').onchange = async e => { const files = [...e.target.files]; e.target.value = ''; if (!files.length) return; const note = $('#mineNote'); note.textContent = 'Запоминаю записи'; try { const { took, unknown } = await tune.add(files); note.textContent = [took.length && `Записей узнал: ${took.length}.`, unknown.length && `Не узнал: ${unknown.join(', ')}.`].filter(Boolean).join(' ') } catch (err) { console.error(err); note.textContent = 'Браузер не сохранил записи: ' + err.message } list() }
  $('#mineClear').onclick = async () => { await tune.clear(); $('#mineNote').textContent = 'Записи убраны из браузера.'; list() }
  // слово закрашено: звук включён. Пока записи грузятся, оно закрашивается
  const show = () => { coat(on, 'Звук'); paint(on, null); const live = !!app.zvuk?.on; on.setAttribute('aria-pressed', live); on.title = live ? 'Выключить звук' : 'Включить звук'; volume.hidden = who.hidden = mine.hidden = !live }
  show()
  on.onclick = async () => {
    const { zvuk } = app; if (zvuk.on) { tune.out(0.4); zvuk.stop(); show(); return }
    const first = !zvuk.ready; if (first) on.disabled = true
    try { await zvuk.start(app.year, f => { if (first) paint(on, f) }); on.disabled = false; show(); if (typeof app.story?.heard === 'function') app.story.heard(); if (zvuk.lost.length) console.warn('Не загрузились:', zvuk.lost.join(', ')) } catch (e) { console.error(e); zvuk.on = false; zvuk.ready = null; on.disabled = false; show(); coat(on, 'Звук не включился, нажми ещё раз') }
  }
  volume.oninput = () => { app.zvuk?.setVolume(+volume.value); tune.setVolume(+volume.value) }
  who.onclick = async () => {
    const list = $('#whoList')
    if (!list.children.length) { const seen = new Map(); for (const r of await (await fetch('zvuk/istochniki.json')).json()) for (const [by, url, terms] of r.from) seen.set(url, [by, terms]); for (const [url, [by, terms]] of seen) { const li = document.createElement('li'); li.append(link(url, by), ', ', LICENSE[terms] ? link(LICENSE[terms], terms) : terms); list.append(li) } const li = document.createElement('li'); li.textContent = 'Ветер, листва, бубенцы, шум колёс и взмах мельничных крыльев сделаны кодом.'; list.append(li) }
    $('#who').showModal(); $('#who').focus()
  }
  $('#whoClose').onclick = () => $('#who').close()
}

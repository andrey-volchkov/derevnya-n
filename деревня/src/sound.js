// Звук деревни: сам модуль и записи делает сфера «Звук» (папка ../звук), здесь кнопка, громкость и место, откуда слушаем.
import { T } from './core.js'
import { Zvuk } from '../../звук/zvuk.js'
import { coat, paint } from './kraska.js'

const $ = s => document.querySelector(s); const LICENSE = { CC0: 'https://creativecommons.org/publicdomain/zero/1.0/deed.ru', 'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/deed.ru', 'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/deed.ru' }
const link = (href, text) => Object.assign(document.createElement('a'), { href, textContent: text, target: '_blank', rel: 'noopener' })

export function sound (app) {
  const on = $('#soundOn'); const volume = $('#volume'); const who = $('#soundWho'); const v = new T.Vector3(); const has = year => __SOUNDS__.includes(year)
  // у каждого года свои звуки. Возы и пахарь звучат там, где едут
  const make = (year, context = null) => { if (!has(year)) return null; const z = new Zvuk('zvuk/', { context }); z.onPath = s => s.id === 'pahar' ? app.plough?.voice(0) : s.id === 'plennye' ? app.teams?.tramp(s.i || 0) : app.teams?.voice(s.i || 0, s.id === 'brichka'); return z }
  app.zvuk = make(app.year); $('#sound').hidden = !app.zvuk
  // слушаем оттуда, где камера: стороны света и метры как на карте
  // а пока камера смотрит в небо, над тем местом, где идёт дело (nebo.js)
  app.hear = () => { const { zvuk } = app; if (!zvuk?.on) return; if (app.nebo.ear) return zvuk.hear(...app.nebo.ear); const p = app.camera.position; app.camera.getWorldDirection(v); zvuk.hear(p.x, -p.z, p.y - Math.max(app.land.height(p.x, p.z), app.land.water), Math.atan2(v.x, -v.z) * 180 / Math.PI) }
  app.sound = {
    /** записи следующего года везём заранее, если звук включён */
    async fetch (year) { if (!app.zvuk?.on || !has(year)) return; try { const { sounds } = await (await fetch(`zvuk/${year}.json`)).json(); const first = s => ['perehod', 'pushka', 'raskat'].includes(s.id) ? 0 : 1; for (const f of new Set(sounds.sort((a, b) => first(a) - first(b)).flatMap(s => s.files))) await (await fetch(`zvuk/sounds/${f}.mp3`)).arrayBuffer() } catch {} },
    /** уходим в другой год (perehod.js): старый стихает, новый начинается ещё в небе, с ветра */
    turn (year) { const old = app.zvuk; const z = app.zvuk = make(year, old?.ctx || null); if (z) { z.volume = +volume.value; z.scene('perehod'); if (old?.on) z.start(year).catch(e => console.error(e)) } old?.leave(old.on ? 5 : 0); $('#sound').hidden = !z; show() }
  }
  // слово закрашено: звук включён. Пока записи грузятся, оно закрашивается
  const show = () => { coat(on, 'Звук'); paint(on, null); const live = !!app.zvuk?.on; on.setAttribute('aria-pressed', live); on.title = live ? 'Выключить звук' : 'Включить звук'; volume.hidden = who.hidden = !live }
  show()
  on.onclick = async () => {
    const { zvuk } = app; if (zvuk.on) { zvuk.stop(); show(); return }
    const first = !zvuk.ready; if (first) on.disabled = true
    try { await zvuk.start(app.year, f => { if (first) paint(on, f) }); on.disabled = false; show(); if (zvuk.lost.length) console.warn('Не загрузились:', zvuk.lost.join(', ')) } catch (e) { console.error(e); zvuk.on = false; zvuk.ready = null; on.disabled = false; show(); coat(on, 'Звук не включился, нажми ещё раз') }
  }
  volume.oninput = () => app.zvuk?.setVolume(+volume.value)
  who.onclick = async () => {
    const list = $('#whoList')
    if (!list.children.length) { const seen = new Map(); for (const r of await (await fetch('zvuk/istochniki.json')).json()) for (const [by, url, terms] of r.from) seen.set(url, [by, terms]); for (const [url, [by, terms]] of seen) { const li = document.createElement('li'); li.append(link(url, by), ', ', LICENSE[terms] ? link(LICENSE[terms], terms) : terms); list.append(li) } const li = document.createElement('li'); li.textContent = 'Ветер, листва, бубенцы, шум колёс и взмах мельничных крыльев сделаны кодом.'; list.append(li) }
    $('#who').showModal(); $('#who').focus()
  }
  $('#whoClose').onclick = () => $('#who').close()
}

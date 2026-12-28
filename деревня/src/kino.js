// Маленький фильм о годе: камера сама показывает, что изменилось и чем обернулся выбор зрителя, потом отдаёт управление. Просил Андрей 24 декабря 2026.
// Снимается в самой деревне: готового видео нет, поверх картины ничего не ложится. Планы по годам в filmy.js.
//   app.kino.start({ cold })      // показать фильм года. cold: страница только открылась, на небе ещё висит год
//   app.kino.skip()               // «Пропустить»
//   app.kino.first(1812)          // откуда начинается фильм: туда приводит камеру переход
// План: cam и at это точки, через которые идут камера и взгляд, [x, y, метров над землёй] или [x, y, высота, true], если высота не от земли, а сама по себе; sec сколько длится; lens угол, 40 обычный, меньше: ближе; lines: [[секунда, строка]]; song: true, если песня перехода ещё звучит;
// move: 'in' трогается с места, 'out' плавно встаёт, 'both' и то и другое, без него камера уже едет и не останавливается; on (app): дело в минуту склейки, пока её не видно.
// zero: план большой истории, которую ведёт отдельный файл (FILMS[год].play, 1837 год: proezd.js): с какой её секунды он начинается. Каждый кадр ей говорят секунду, и она сама ставит свет, тени, погоду, а если надо, и камеру.
// Прохожие, которые окажутся у самой камеры, на этот план уходят: вблизи ни лица, ни шаг показывать нельзя.
import { T, U, V, clamp } from './core.js'
import { slide } from './nebo.js'
import { FILMS } from './filmy.js'

const $ = s => document.querySelector(s); const CLOSE = 9; const FAST = 1.35      // ближе скольких метров к пути камеры прохожих нет; скорость на стыке, если план трогается или встаёт
const PACE = { in: u => slide(0, 0, 1, FAST, 1, u), out: u => slide(0, FAST, 1, 0, 1, u), both: u => slide(0, 0, 1, 0, 1, u) }
const line = points => { if (points.length === 1) return () => points[0]; const c = points.length === 2 ? new T.LineCurve3(...points) : new T.CatmullRomCurve3(points, false, 'centripetal'); return u => c.getPointAt(clamp(u)) }

export class Kino {
  constructor (app) { this.app = app; this.on = false; this.hidden = [] }
  /** у 1800 года вместо фильма своё начало (nachalo.js) */
  has (year = this.app.year) { return !this.app.calm && (year === 1800 || !!FILMS[year]) }
  spot ([x, y, h, flat]) { const { land } = this.app; return V(x, flat ? h : Math.max(land.height(x, -y), land.water) + h, -y) }
  make (o) { const [p, t] = [o.cam, o.at].map(list => line(list.map(q => this.spot(q)))); return { ...o, p, t, pace: PACE[o.move] || (u => u) } }
  films (year) { return FILMS[year].shots() }
  first (year) { const [o] = this.films(year); return [this.spot(o.cam[0]), this.spot(o.at[0])] }

  start ({ cold = false } = {}) {
    const { app } = this; const film = FILMS[app.year]; this.list = [...(cold && film.cold || []), ...film.shots()]; if (cold) this.lay(); this.i = -1; this.on = true; this.sung = false; app.rig.glide = null; app.rig.lock = true; app.stage('ask'); document.body.classList.add('film'); this.cut()
  }
  /** следующий план */
  cut () {
    const o = this.list[++this.i]; this.back(); this.road(o?.empty); if (!o) return this.end(true); o.on?.(this.app); this.fill(o.fill); this.now = this.make(o); this.t = 0; this.said = 0; this.say(''); this.clear(this.now)
    // песня из перехода тянется на первый план, дальше слышно деревню. song: на этом плане она ещё поёт
    if (this.i && !this.sung && !o.song) { this.sung = true; this.app.music?.(this.app.year, 'out') }
  }
  say (text) { const el = $('#line'); el.classList.remove('off'); this.app.choice.say(text) }

  // ---------------------------------------------------------------- прохожие у самой камеры
  clear (o) { const { folk } = this.app; if (!folk) return; const path = Array.from({ length: 9 }, (_, i) => o.p(i / 8)); for (const m of folk.men) if (m.way && !m.led && !m.gone && path.some(p => Math.hypot(p.x - m.at.x, p.y - m.at.y - 1, p.z - m.at.z) < CLOSE)) { m.gone = true; this.hidden.push(m) } }
  /** empty: на этом плане по дороге никто не едет, иначе воз прошёл бы вплотную */
  road (empty = false) { const { teams } = this.app; if (teams && empty !== !!this.quiet) teams.hush = this.quiet = empty }
  back () { for (const m of this.hidden) m.gone = false; this.hidden = []; this.fill() }
  /** fill: во сколько раз светлее тень на этом плане. Нужно вещам вблизи, снятым против солнца. Со сменой плана всё возвращается */
  fill (k) { const { uSkyC, uLowC } = this.app.U; if (this.plain) { uSkyC.value.copy(this.plain[0]); uLowC.value.copy(this.plain[1]); this.plain = null } if (k) { this.plain = [uSkyC.value.clone(), uLowC.value.clone()]; uSkyC.value.multiplyScalar(k); uLowC.value.multiplyScalar(k * 1.15) } }
  /** вещи, которые нужны фильму: их видно и потом, а уберёт их рассказ года, когда начнётся (stranica.js, tidy) */
  lay () { const { page } = this.app; page.tidy(); for (const o of this.films(this.app.year)) for (const [name, x, y, deg, more] of o.with || []) page.thing(name, x, y, deg, more); this.play?.gone(); this.play = FILMS[this.app.year].play?.(this.app) || null }
  /** новый год уже стоит, но его ещё не видно: разложить вещи и убрать прохожих с первого плана */
  ready () { if (this.has()) { this.lay(); this.back(); this.clear(this.make(this.films(this.app.year)[0])) } }

  move (dt) {
    dt = Math.min(dt, 0.1); const o = this.now; const { app } = this; const { camera, rig } = app; this.t = Math.min(this.t + dt, o.sec); const u = o.pace(this.t / o.sec); const p = o.p(u); const at = o.t(u)
    camera.position.copy(p); camera.up.set(0, 1, 0); const [a, b = a] = [o.lens ?? 40].flat(); app.lens(a + (b - a) * u); camera.lookAt(at); camera.updateMatrixWorld(); rig.pos.copy(p); this.at = at; if (o.zero != null) this.at = this.play?.step(o.zero + this.t, o, dt) || at
    const L = o.lines || []; if (this.said < L.length && this.t >= L[this.said][0]) this.say(L[this.said++][1]); const till = this.said < L.length ? L[this.said][0] : o.sec; if (this.said && till - this.t < 0.45) $('#line').classList.add('off')
    if (this.t >= o.sec) this.cut()
  }
  skip () { if (!this.on) return; this.back(); this.road(); this.end(false) }
  /** seen: досмотрели. Дальше вопрос года, а нет его, гуляем. Объектив не трогаем: к обычному углу года его плавно ведёт app.ease, а сменить сразу значит дёрнуть картинку на стыке */
  end (seen) {
    const { app } = this; this.on = false; this.play?.end(seen); this.play = null; app.rig.lock = false; if (!seen || app.wide === 40) app.lens(app.wide); app.rig.put(app.rig.pos.clone(), this.at.clone()); this.say(''); document.body.classList.remove('film'); if (!this.sung) { this.sung = true; app.music?.(app.year, 'out') }
    app.choice.wait(null); app.signed?.(); if (seen && app.story) { app.story.begin(false, true); return } app.stage('free'); if (!seen) app.kadry.go('prud')
  }
}

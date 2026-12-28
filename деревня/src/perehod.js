// Из года в год: деревня одного года уходит, и та же деревня встречает зрителя через много лет. Страница не перезагружается: новый год собирается, пока старого не видно.
// Приём у каждой пары лет может быть свой: он записан в PAIRS под именем из WAYS. Пары в списке нет: работает обычное небо, поэтому переход есть между любыми соседними годами.
//   app.leap.go(1812)      // уйти в этот год
//   app.leap.next          // какой год следующий, null: последний
// Чтобы добавить приём (метель, отражение в пруду, облёт дуба), хватит класса с тем же, что у Sky: constructor (app, year, note), move (dt), который вернёт false, когда всё кончилось, и hurry (). place: на какой точке обзора остановились, null: ни на какой.
//
// Музыка: место под неё готово. Если на странице есть app.music, её зовут трижды: app.music(год, 'in'), когда камера пошла вверх, app.music(год, 'down'), когда новый год собран и камера пошла вниз, и app.music(год, 'out'), когда зритель уже в деревне и песне пора стихать.
import { U, V, clamp, smooth } from './core.js'
import { Sign, font } from './kraska.js'
import { ease, slide, way, mist } from './nebo.js'
import { air } from './village.js'
import { look } from './years.js'
import { Oblet } from './oblet.js'
import { Chugunka } from './chugunka.js'
import { Sad } from './sad.js'
import { Vecher } from './vecher.js'
import { Izba } from './izba.js'

const RAD = Math.PI / 180

// Небо между годами. Секунды: до UP камера всплывает над старой деревней, до DOWN в кадре одно небо, к END стоит на первом месте нового года. Не успел новый год собраться: ждём его в небе, снег и облака идут
const UP = 4.6; const DOWN = 13.4; const END = 21; const HIGH = 60; const OVER = 6.5 * RAD      // насколько поднимаемся над последним местом; нижний край кадра выше горизонта на столько
// 1812: закат гаснет, наползают тучи. Гремит далеко, будто гроза, но это пушки: вспышки снизу подсвечивают тучи и с каждым разом яснее показывают год. Потом из этих же туч идёт снег
const STORM = {
  sky: [[0.10, 0.09, 0.13], [0.36, 0.16, 0.12], [0.07, 0.08, 0.13], [0.15, 0.11, 0.14], [0.025, 0.035, 0.07], [0.16, 0.08, 0.06], [0.035, 0.042, 0.07], [0.12, 0.13, 0.18], [0.25, 0.18, 0.18], [0.09, 0.10, 0.14], [0.15, 0.12, 0.14], [0.028, 0.034, 0.06], [0.095, 0.105, 0.155], [0.17, 0.15, 0.18]], cover: [0.20, 0.20]
}
const PAIRS = {
  '1800-1812': {
    by: 'nebo', storm: STORM, snow: 9.6,
    // секунда, куда от взгляда (радианы), высота над горизонтом, сила, ширина, через сколько долетит звук, который из четырёх ударов
    guns: [[5.3, -0.42, 0.10, 1.0, 0.05, 1.5, 4], [6.7, 0.36, 0.12, 1.3, 0.06, 1.2, 3], [7.15, 0.24, 0.10, 0.9, 0.04, 1.3, 4], [8.3, -0.14, 0.16, 1.9, 0.12, 0.8, 2], [9.2, 0.10, 0.22, 2.6, 0.22, 0.55, 1], [10.5, -0.5, 0.08, 0.9, 0.05, 1.6, 4], [11.6, 0.44, 0.08, 1.1, 0.06, 1.4, 3], [12.7, -0.25, 0.06, 0.7, 0.05, 1.7, 4]], roll: 7.4
  },
  '1812-1837': { by: 'dub' },
  '1837-1861': { by: 'sad' },
  '1861-1873': { by: 'poezd' },
  '1873-1886': { by: 'ogni' },
  '1886-1898': { by: 'izba' }
}
const WAYS = { nebo: (...a) => new Sky(...a), dub: (...a) => new Oblet(...a), sad: (...a) => new Sad(...a), poezd: (...a) => new Chugunka(...a), ogni: (...a) => new Vecher(...a), izba: (...a) => new Izba(...a) }

const mix = (a, b, k) => a + (b - a) * k; const each = (out, a, b, k) => out.map((q, i) => mix(a[i], b[i], k))
// вспышка: сразу ярко, дрожит и гаснет
const flare = t => t < 0 ? 0 : (1 - Math.exp(-t * 60)) * (Math.exp(-t * 5.2) + 0.55 * Math.exp(-(((t - 0.17) / 0.05) ** 2)) + 0.3 * Math.exp(-(((t - 0.34) / 0.07) ** 2)))

class Sky {
  constructor (app, year, note) {
    const { rig, camera, nebo } = app; this.app = app; this.year = year; this.note = note; this.face = look(year); this.t = 0; this.rate = 1; this.fell = false; this.length = END; this.from = camera.position.clone(); const d = camera.getWorldDirection(V(0, 0, 0)); rig.glide = null; const [p, at] = this.goal(); const e = at.clone().sub(p).normalize()
    const half = camera.fov * RAD / 2; this.el0 = Math.asin(d.y); this.az0 = Math.atan2(d.x, -d.z); const az1 = Math.atan2(e.x, -e.z); this.turn = Math.atan2(Math.sin(az1 - this.az0), Math.cos(az1 - this.az0)); this.el1 = Math.asin(e.y); this.top = half + OVER; this.end = p; this.at = at
    // небо сейчас: день, закат или то, что между ними
    const a = look(app.year).air; const k = this.k0 = nebo.k; this.now = { sky: a.day.map((c, i) => each([0, 0, 0], c, U.uSkyE.value[i].toArray(), k)), cover: a.cover }; this.sun0 = U.uDawn.value.clone(); this.sun1 = null; this.ran = U.uDrift.value; this.fall0 = U.uFall.value
    this.guns = (note.guns || []).map(g => ({ g, seen: false, heard: false })); app.view.nebo(true); document.body.classList.add('up', 'leap'); app.music?.(year, 'in'); app.sound?.turn(year)
  }
  hurry () { this.rate = 1.6 }

  move (dt) {
    const { app, note } = this; const { camera, rig } = app; const was = this.t; let t = was + dt * this.rate
    if (was < UP && t >= UP) this.above(); if (t > DOWN && !this.here) t = Math.min(t, Math.max(was, DOWN)); this.t = t = Math.min(t, END); if (!this.fell && this.here && t > DOWN) { this.fell = true; app.music?.(this.year, 'down') } this.age = (this.age || 0) + dt
    // дольше, чем задумано, в небе не стоим молча: пушки и облака продолжают своё
    this.air(t); this.shoot(t); this.write(t)
    const az = this.az0 + this.turn * ease(t / (UP + 0.9)) + 0.05 * Math.sin((t - UP) * 0.16) * smooth(UP, UP + 3, t) * (1 - smooth(DOWN, END - 1, t)); const el = t < UP ? slide(this.el0, 0, this.top, 0.01, UP, t) : t < DOWN ? this.top + 0.01 * Math.sin((t - UP) * 0.35) : mix(this.top, this.el1, ease((t - DOWN) / 5.6)) - 10.5 * RAD * Math.sin(Math.PI * clamp((t - DOWN - 0.9) / (END - DOWN - 0.9))) ** 2
    if (t < UP) camera.position.copy(this.from).setY(mix(this.from.y, Math.max(this.from.y + 14, this.end.y + HIGH), ease(t / UP * 0.92))); else camera.position.copy(this.high).lerp(this.end, ease((t - DOWN) / (END - DOWN)))
    rig.pos.copy(camera.position); camera.up.set(0, 1, 0); camera.lookAt(way(az, el, v).add(camera.position)); camera.updateMatrixWorld()
    if (t < END) return true; rig.put(this.end, this.at); this.finish(); return false
  }

  // деревни в кадре больше нет: переносим камеру туда, откуда будем спускаться, и начинаем собирать новый год
  above () { this.high = this.height(this.end, this.at); this.app.turn(this.year, () => this.t >= DOWN - 2.2).then(() => this.landed()).catch(e => { console.error(e); location.search = '?god=' + this.year }) }
  height (end, at) { const back = end.clone().sub(at).setY(0).normalize(); return end.clone().addScaledVector(back, 30).setY(end.y + HIGH) }
  // куда спускаемся: туда, где начнётся фильм нового года (kino.js), а нет его, к пруду
  goal () { const { app, year } = this; return app.kino.has(year) ? app.kino.first(year) : app.rig.spot('prud') }
  landed () { const { app } = this; const { rig } = app; const [p, at] = this.goal(); app.kino.ready(); if (!app.kino.has()) rig.solve(p); this.end = p; this.at = at; this.high = this.height(p, at); app.view.nebo(true); this.sun1 = U.uSun.value.clone(); if (this.sign) app.scene.add(this.sign.mesh); this.here = true }

  // краски: от нынешних к тучам, от туч к дню нового года
  air (t) {
    const next = this.face.air; const s = this.note.storm; const b = smooth(s ? 11.6 : 4, s ? 18.6 : 15, t); const a = s ? smooth(1.6, 7, t) : 0; const M = this.now.sky.map((c, i) => { let q = c; if (s) q = each(q, q, s.sky[i], a); return each(q, q, next.day[i], b) })
    for (const u of [U.uSkyD, U.uSkyE]) u.value.forEach((v, i) => v.set(...M[i])); const c = [0, 1].map(i => mix(s ? mix(this.now.cover[i], s.cover[i], a) : this.now.cover[i], next.cover[i], b)); U.uCover.value.set(...c); U.uEve.value = this.k0 * (1 - smooth(3, 12, t))
    if (this.sun1) U.uDawn.value.copy(this.sun0).lerp(this.sun1, smooth(DOWN - 1, 18, t)).normalize(); U.uDrift.value = this.ran + 0.62 * ease(t / END) + (this.age - t) * 0.01
    U.uFall.value = Math.max(this.fall0 * (1 - smooth(0, 3, t)), this.face.fall ? smooth(this.note.snow ?? 9.6, 13.4, t) : 0); this.app.view.heaven()
  }

  // дальние вспышки и удары вслед за ними
  shoot (t) {
    const f = U.uFlash.value; f.z = 0; const { app } = this; const az = this.az0 + this.turn * ease(t / (UP + 0.9)) + 0.05 * Math.sin((t - UP) * 0.16) * smooth(UP, UP + 3, t) * (1 - smooth(DOWN, END - 1, t)); let best = 0
    for (const q of this.guns) { const [at, side, high, force, wide, late, shot] = q.g; const k = flare(t - at) * force; if (!q.seen && t >= at) { q.seen = true; q.az = az + side } if (k > best) { best = k; f.set(q.az ?? az + side, high, k, wide) } if (!q.heard && t >= at + late) { q.heard = true; app.zvuk?.once('pushka', shot) } } this.bang = best
    if (this.note.roll && !this.rolled && t >= this.note.roll) { this.rolled = true; app.zvuk?.once('raskat') }
  }

  // год: сначала его на миг показывают вспышки, потом он остаётся на тучах и тает, когда камера пошла вниз
  write (t) {
    const guns = this.guns.length; if (!this.sign && t > UP + 0.25) { this.sign = new Sign(this.app, this.year, this.face.line || 'Деревня N', true, true) } const q = this.sign; if (!q || q.done) return
    const stay = guns ? smooth(9.15, 9.9, t) : smooth(6.2, 8.4, t); const go = clamp((t - DOWN - 0.5) / 3); q.u.uLit.value = clamp(stay + (guns && t > 6 ? this.bang * 0.6 : 0)); q.u.uGo.value = Math.max(0.3 * (1 - (guns ? smooth(8.2, 10.4, t) : smooth(6.2, 9.6, t))), go); if (go >= 1) { q.gone(); q.done = true }
  }

  finish () { const { app } = this; U.uFlash.value.z = 0; app.view.nebo(false); app.nebo.renew(); U.uDawn.value.copy(U.uSun.value); this.sign?.done || this.sign?.gone(); air(this.face.air); app.view.heaven(); document.body.classList.remove('up', 'leap') }
}
const v = V(0, 0, 0)

// У кого в системе выключены движения: картинка гаснет, внизу уже другой год
class Fade {
  constructor (app, year) { this.app = app; this.year = year; this.t = 0; document.body.classList.add('up', 'leap'); app.music?.(year, 'in'); app.sound?.turn(year) }
  hurry () {}
  move (dt) {
    const { app } = this; if (U.uHaze.value !== this.mine) { this.mine = U.uHaze.value; this.air = this.mine.clone() } this.t += dt; if (!this.here) { mist(this.air, clamp(this.t / 1.2)); if (this.t > 1.2 && !this.asked) { this.asked = true; app.turn(this.year).then(() => { app.rig.jump('prud'); app.view.nebo(false); U.uDawn.value.copy(U.uSun.value); U.uFall.value = look(this.year).fall || 0; air(look(this.year).air); app.view.heaven(); this.here = true; this.t = 0; app.music?.(this.year, 'down') }).catch(e => { console.error(e); location.search = '?god=' + this.year }) } return true }
    mist(this.air, clamp(1 - this.t / 1.2)); if (this.t < 1.2) return true; document.body.classList.remove('up', 'leap'); return false
  }
}

export class Perehod {
  constructor (app) { this.app = app; this.on = false; this.run = null }
  get next () { const later = this.app.years.filter(y => y > this.app.year); return later.length ? Math.min(...later) : null }
  /** зритель вот-вот уйдёт: файлы следующего года можно везти заранее */
  ready () { const y = this.next; if (y && !this.asked?.[y]) { (this.asked ??= {})[y] = true; this.app.load(y).catch(() => { this.asked[y] = false }); this.app.sound?.fetch(y); font() } }
  go (year) {
    if (this.on) return; const { app } = this; app.entry?.leave(true); if (app.nebo.on) app.nebo.stop(); app.story?.end(); const pair = PAIRS[`${app.year}-${year}`] || {}; app.choice.close(); app.choice.say(''); this.run = app.calm ? new Fade(app, year) : (WAYS[pair.by] || WAYS.nebo)(app, year, pair); this.on = true
  }
  hurry () { if (this.on) this.run.hurry() }
  move (dt) { if (this.run.move(dt)) return; const { place = 'prud' } = this.run; this.on = false; this.run = null; const { app } = this; app.zvuk?.scene(null); const film = app.kino.has(); if (!film) app.music?.(app.year, 'out'); app.arrived?.(place, film); if (film) app.kino.start() }
  /** снегопад после спуска понемногу редеет до обычного */
  step (dt) { const f = this.app.story?.fall ?? (look(this.app.year).fall || 0); const u = U.uFall; if (u.value !== f) u.value = Math.abs(u.value - f) < 0.002 ? f : u.value + (f - u.value) * Math.min(1, dt * 0.16) }
}

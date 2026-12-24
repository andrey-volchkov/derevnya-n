// «Где копать колодец», май 1800 года. Задание: РЕШЕНИЯ-1800.md, показ после ответа переделан по слову Андрея 24 декабря 2026: никто никуда не идёт и ничего не копает, картина переписывается мазками (perepis.js), и под ними уже готовый колодец и вечер.
// Метры карты: x на восток, y на север. Новому выбору хватит такого же файла: сходка, два-четыре места и для каждого итог (люди, вещи, земля, откуда смотрим).
import { T, U, V, clamp, smooth } from './core.js'
import { Led, Track, azimuth } from './led.js'
import { Piece } from './podvizh.js'

// В задании сходка в (-4, 28), но там на карте огороженный огород, поэтому собрались на семь метров западнее, у дороги
const AT = [-9.5, 27.5]; const POND = [[8, -45, 5.4], [-3, -57, -5]]; const NEAR = [[-4.5, 19.5, 5], [-9.4, 27.6, 2]]; const OVER = [[-14, -66, 50], [-4, 26, 0]]
const IVORY = '#ffffff'; const CLAY = '126,80,60'
// восемь человек на сходке. at: где стоит от середины, az: куда смотрит, act: движение, с которым заводится вещь в руках, stand: как стоит
const GROUP = [
  { who: 'muzhik', act: 'lopata', stand: 'stoit_lopata', at: [-1.9, 0.9], az: 112, dye: { top: IVORY, low: '#8f9bb8' } }, { who: 'paren', act: 'lopata', stand: 'stoit_lopata', at: [2.2, 1.3], az: 236, late: 1.5, dye: { top: '#e9c9a0' } },
  { who: 'muzhik', act: 'lopata', stand: 'stoit_lopata', at: [-2.5, -0.9], az: 74, dye: { top: '#c9d2e6' } }, { who: 'starik', act: 'pokazyvaet', stand: 'pokazyvaet', mirror: false, at: [0.3, 2.1], az: 187 },
  { who: 'baba', act: 'voda', stand: 'zhdet_voda', at: [2.7, -0.5], az: 278, dye: { top: IVORY, low: '#a8483e', hat: '#eeb650' } }, { who: 'baba', act: 'govorit', stand: 'govorit', tall: 1, at: [-0.9, 2.7], az: 160, dye: { top: '#f4e8d0', low: '#5a74a8', hat: '#e05a44' } },
  { who: 'devochka', act: 'lepit', stand: 'stoit', at: [-0.7, -1.5], az: 22 }, { who: 'malchik', act: 'lepit', stand: 'stoit', at: [1.2, -1.1], az: 318 }
]
// соседи: есть только в итоге посреди деревни
const HOSTS = [{ who: 'baba', act: 'govorit', stand: 'govorit', dye: { top: '#e8c9bc', low: '#6d8a5c', hat: '#fbf6ea' } }, { who: 'starik', act: 'stoit', stand: 'stoit' }, { who: 'paren', act: 'stoit', stand: 'stoit', dye: { top: '#a9bfe0' } }]
export const CAST = [...GROUP, ...HOSTS].map((m, i) => ({ who: m.who, dye: m.dye, act: m.act, mirror: m.mirror, tall: m.tall, at: AT, az: 0, led: true, late: m.late ?? i * 1.7 }))
const EMPTY = [[0.35, 0.05], [0.9, 0.35]]             // пустые вёдра в траве посреди сходки

// в списке построек колодец-1 стоит в (30, 53), но вечером там тень от избы: сдвинут на пять метров по той же лужайке, на солнце
const C = [33.6, 57]; const R = [-42.6, -0.6]
// место у колодца: угол от севера по часовой и расстояние
const by = ([x, y], az, r) => [x + r * Math.sin(az * Math.PI / 180), y + r * Math.cos(az * Math.PI / 180)]
const CLIMB = new Track([[-41.3, -3.9], [-39.7, -5.2], [-38.9, -4.2], [-38, -2], [-37, -0.7], [-35.4, -0.7], [-33.2, 0]])      // ступеньки из оврага
// Итог. men: по порядку GROUP и HOSTS, где кто стоит, куда смотрит и как; null: его здесь нет. things: вещь, место, поворот, размер. soil: вытоптанная земля. view: откуда смотрим, from: высота точки, от которой расходятся мазки
export const ANSWERS = {
  posredi: {
    words: ['Посреди деревни', 'Вода у каждого порога,', 'но копать глубоко и долго'], at: C, r: 11, up: 4, sound: 'posredi', line: 'Вода теперь рядом. Этот колодец ещё вспомнят', from: 1.5, view: [[43.4, 48.0, 5.6], [33.8, 57, 3.9]],
    men: [{ at: by(C, 14, 2.3), az: 196 }, { at: by(C, 78, 2.7), az: 262 }, { at: by(C, 338, 2.6), az: 150 }, { at: by(C, 296, 2.7), az: 122, stand: 'govorit' }, { at: by(C, 112, 4.3), az: 235 }, { at: by(C, 214, 1.75), az: 262, stand: 'govorit' }, { at: by(C, 176, 2.5), az: 338 }, { at: by(C, 190, 3.2), az: 6 }, { at: by(C, 236, 2.55), az: 95 }, { at: by(C, 282, 3.6), az: 100 }, { at: by(C, 316, 4.4), az: 130 }],
    things: [['kolodec', C, 225], ['koryto', by(C, 142, 3.3), 38, 0.86], ['vedro_polnoe', by(C, 205, 1.22), 20, 1.1, 0.58], ['vedro', by(C, 246, 1.24), 80, 1.1, 0.58], ['kucha', by(C, 322, 5.2), 70, 0.7, -0.1]],
    soil: [[33.6, 57, 2.9, 2.9, 0, 0.8], [30.6, 58.6, 3, 0.9, 2.6, 0.6], [35.4, 52.8, 3.4, 0.9, -1.1, 0.6]], box: [33.6, 57, 0.95, 0.95, 1.2, 0.785]
  },
  ovrag: {
    words: ['В овраге', 'Вода близко, выкопают быстро,', 'но носить в гору каждый день'], at: [-41, 1], r: 9, up: 3, sound: 'ovrag', line: 'Вода чистая, а земля красная. Про неё ещё вспомнят', from: 1, view: [[-46.2, -14.4, -1.5], [-40.6, -1.4, -2.7]],
    men: [{ at: by(R, 62, 1.9), az: 240 }, { at: by(R, 300, 1.9), az: 130 }, { at: [-44.6, 1.2], az: 140 }, { at: [-37.8, 1.6], az: 236, stand: 'stoit' }, { at: 4.4, az: 40 }, { at: by(R, 128, 1.75), az: 300, stand: 'govorit' }, { at: [-40.4, -3.5], az: 205, stand: 'lepit' }, { at: [-39.3, -3.0], az: 236, stand: 'lepit' }, null, null, null],
    things: [['kolodec_ovrag', R, 262], ['kucha_glina', [-39.9, 0.2], 150, 1.35, -0.12], ['syrec', [-45.4, -1.9], 100], ['vedro_polnoe', by(R, 158, 1.9), 20, 1, 0.12], ['vedro', by(R, 176, 2.1), 80, 1, 0.12]], steps: true,
    soil: [[-42.4, -1.2, 3.2, 2.8, 0, 0.9, CLAY], [-39.8, -4.6, 1.8, 1.4, 0, 0.85, CLAY], [-38, -2.4, 1.2, 2.6, -0.3, 0.85, CLAY], [-35.6, -0.7, 2.4, 1, 0.1, 0.7, CLAY]], box: [-42.6, -0.6, 0.95, 0.95, 1.7, 0]
  }
}
const PLACES = Object.entries(ANSWERS).map(([key, { words, at, r, up }]) => ({ key, words, at, r, up }))
// от чего ложится тень: сама вещь коробкой, у журавля ещё столб и жердь
const tall = (r, h) => [[-r, 0, 0], [r, 0, 0], [r, 0, h], [-r, 0, h]]; const pole = ([x0, z0], [x1, z1], r) => { const l = Math.hypot(x1 - x0, z1 - z0); const u = -(z1 - z0) / l * r; const v = (x1 - x0) / l * r; return [[x0 - u, 0, z0 - v], [x0 + u, 0, z0 + v], [x1 + u, 0, z1 + v], [x1 - u, 0, z1 - v]] }
const SHADE = { kolodec: [...tall(0.95, 1.1), ...pole([-3.1, 0], [-3.05, 4.5], 0.17), ...pole([-6.4, 2], [-3.1, 4.3], 0.12), ...pole([-3.1, 4.3], [0, 6.4], 0.08)], kolodec_ovrag: [...tall(0.95, 0.85), [0, -1.1, 0], [0, 1.2, 0], [0, 1.2, 1.6], [0, -1.1, 1.6]], koryto: tall(1.3, 0.75), kucha: tall(1.2, 1), kucha_glina: tall(1.2, 1), syrec: tall(1, 0.5), vedro: tall(0.17, 0.3), vedro_polnoe: tall(0.17, 0.3) }

export class Kolodec {
  constructor (app) {
    this.app = app; this.answers = ANSWERS; const { folk, goods, veil } = app; this.led = folk.led = new Led(folk); this.men = this.led.men; this.group = this.men.slice(0, GROUP.length); this.timers = []; this.state = ''; this.sunny = U.uSunC.value.clone(); this.sky = U.uSkyC.value.clone(); this.dusk = -1
    this.carriers = folk.men.filter(m => !m.led && m.act === m.head.acts.voda); const piece = name => new Piece(goods, name, veil, SHADE[name]); this.pails = [piece('vedro'), piece('vedro')]; this.yoke = piece('koromyslo')
    this.ends = Object.fromEntries(Object.entries(ANSWERS).map(([k, a]) => [k, a.things.map(([name, at, deg, size = 1, up = 0]) => ({ q: piece(name), at, deg, size, up }))])); this.stairs = Array.from({ length: Math.floor((CLIMB.long - 0.5) / 0.72) }, () => piece('stupen'))
    this.things = [...this.pails, this.yoke, ...Object.values(this.ends).flat().map(e => e.q), ...this.stairs]; this.reset()
  }

  // ---------------------------------------------------------------- время рассказа. Начали заново: всё, что ждало, забыто
  wait (left) { return new Promise(done => this.timers.push({ left, done })) }
  until (ready) { return new Promise(done => this.timers.push({ ready, done })) }
  fly (view, long) { if (!this.own) this.app.rig.fly(...view, { calm: this.app.calm, long }) }
  touched () { this.own = true; this.app.repaint.hurry() }
  sound (name) { this.app.zvuk?.scene(name) }

  /** вещь в руках видна только за делом: глина у детей */
  hold (m, yes) { m.kit ??= m.parts.slice(); m.parts = yes ? m.kit : m.kit.slice(0, 1) }
  /** плавно перейти от одного занятия на месте к другому */
  change (m, name) { const to = m.head.acts[name]; if (m.rest === to) return; m.act = m.rest; m.rest = to; m.go = 1 }
  place (m, i, at, az, stand) { const q = GROUP[i] || HOSTS[i - GROUP.length]; this.led.put(m, { at, az, walk: q.act === 'voda' || q.act === 'lopata' ? q.act : 'tolpa', stand: stand || q.stand }); if (q.act === 'lepit') this.hold(m, stand === 'lepit') }

  // вытоптать землю у колодца или вернуть траву
  wear (a) { const { land, view, rig } = this.app; if (!a && !this.worn) return; this.grass ??= land.cn.slice(); land.cn.set(this.grass); this.worn = !!a; for (const [x, y, hu, hv, t] of a?.soil || []) land.trample(x, y, hu * 0.8, hv * 0.8, t, 0); view.wear(a?.soil || []); rig.extra(a ? [((q, h) => [q[0], q[1], h - 0.5, h + q[4], q[2], q[3], q[5]])(a.box, land.height(a.box[0], -a.box[1]))] : []) }

  reset () {
    this.app.repaint?.stop(); this.timers = []; this.state = 'сходка'; this.own = false; this.answer = null; this.evening = 0; for (const q of this.things) q.hide(); for (const m of this.men) { m.gone = true; m.task = null } for (const m of this.carriers) m.gone = false; if (this.app.rig) this.wear(null)
    GROUP.forEach(({ at: [u, v], az }, i) => this.place(this.group[i], i, [AT[0] + u, AT[1] + v], az)); EMPTY.forEach(([u, v], i) => this.pails[i].stand(AT[0] + u, AT[1] + v, 40 + i * 70, { size: 1.15, up: 0.07 })); this.yoke.stand(AT[0] - 0.4, AT[1] - 0.5, 24, { size: 1.1, up: 0.1 })
  }

  async begin (again = false) {
    const { choice, stage } = this.app; choice.close(true); this.reset(); stage('ask'); this.sound('kolodec'); choice.wait(AT, 7)
    if (!again) { choice.say('Воду носят из пруда'); this.fly(POND); await this.wait(this.app.calm ? 3 : 5.6); this.fly(NEAR); await this.wait(this.app.calm ? 3 : 5.6) }
    choice.cloud(1); this.fly(OVER); await this.wait(again ? 2.4 : 4.2)
    const { key, own } = await choice.ask({ line: 'Вода в пруду мутная. Где копать колодец?', places: PLACES, from: OVER, glow: true, byDefault: 'posredi', minute: 60, aim: k => this.turnTo(k) }); await this.go(key, own)
  }

  // к чему зритель присматривается, туда поворачиваются все восемь, а мужики перехватывают лопаты
  turnTo (key) { this.group.forEach((m, i) => { const at = [m.pos.x, -m.pos.z]; const to = key ? azimuth(at, ANSWERS[key].at) : GROUP[i].az; this.led.look(m, m.rest === m.head.acts.pokazyvaet && key ? to - 43 : to, 0.08 + (i * 5 % 7) * 0.09); if (i < 3) this.change(m, key ? 'zhdet_lopata' : 'stoit_lopata') }) }

  // ответ дан: камера спускается к пустому месту, и картина переписывается
  async go (key, own) {
    const { choice, stage, repaint, rig } = this.app; const a = this.answer = ANSWERS[key]; this.own = false; this.state = 'к месту'; this.sound(null); choice.wait(null); choice.say(a.words[0]); await this.wait(0.7); choice.hush(); this.fly(a.view, 3.2); await this.until(() => !rig.glide); await this.wait(0.35)
    this.state = 'мазки'; choice.say(''); const dry = repaint.begin([...a.at === C ? C : R, a.from]); this.settle(key); await dry; this.state = 'готово'; this.sound(a.sound); choice.say(own ? a.line : 'Решили там, где всем близко'); await this.wait(6); stage('after', 'А если иначе?')
  }

  /** разом поставить готовый итог: вечер, колодец, люди вокруг */
  settle (key) {
    const a = this.answer = ANSWERS[key]; this.app.choice.clear(); this.evening = 1; this.light(1); for (const q of [...this.pails, this.yoke]) q.hide(); for (const m of this.carriers) m.gone = true; this.wear(a)
    this.men.forEach((m, i) => { const q = a.men[i]; if (!q) { m.gone = true; return } const at = typeof q.at === 'number' ? (p => [p.x, -p.z])(CLIMB.at(q.at, V(0, 0, 0))) : q.at; this.place(m, i, at, q.az, q.stand) }); for (const { q, at, deg, size, up } of this.ends[key]) q.stand(...at, deg, { size, up })
    if (a.steps) this.stairs.forEach((q, i) => { const d = 0.4 + i * 0.72; const p = CLIMB.at(d, V(0, 0, 0)); const n = CLIMB.at(d + 0.3, V(0, 0, 0)); q.stand(p.x, -p.z, Math.atan2(-(n.z - p.z), n.x - p.x) * 180 / Math.PI, { up: 0.05 }) })
  }

  /** зритель передумал смотреть: день возвращается, люди остаются, где были */
  end () { this.app.repaint.stop(); this.timers = []; this.app.choice.close(); this.state = 'вышли'; if (!this.worn) this.evening = 0; this.sound(null); this.app.stage('free') }

  // вечер: свет теплеет и густеет, тени стоят
  light (k) { if (this.dusk === k) return; this.dusk = k; k = smooth(0, 1, k); U.uSunC.value.copy(this.sunny).multiply(tint.set(1 + 0.02 * k, 1 - 0.20 * k, 1 - 0.46 * k)); U.uSkyC.value.copy(this.sky).multiply(tint.set(1, 1 - 0.08 * k, 1 - 0.06 * k)) }
  step (dt) {
    for (const q of this.timers.slice()) { if (q.left !== undefined) q.left -= dt; if (q.left !== undefined ? q.left <= 0 : q.ready()) { this.timers.splice(this.timers.indexOf(q), 1); q.done() } }
    this.led.step(dt); for (const q of this.things) q.far(this.app.camera.position); if (this.dusk !== this.evening) this.light(this.dusk < 0 ? this.evening : this.dusk + clamp(this.evening - this.dusk, -dt / 2.5, dt / 6))
  }
}
const tint = new T.Vector3(1, 1, 1)

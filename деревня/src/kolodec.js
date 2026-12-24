// «Где копать колодец», май 1800 года. Задание: РЕШЕНИЯ-1800.md. Самый первый выбор: два места, никакой беды, и через минуту видно, что получилось.
// Метры карты: x на восток, y на север. Проверить тропы: node tools/lyudi.mjs 1800
// Земля под ямой не вырезана: копающие опускаются (down), остальное закрывают сама земля и тёмный круг. Яма, куча и сруб это вещи из podvizh.js.
import { T, U, V, clamp, smooth } from './core.js'
import { Led, Track, azimuth } from './led.js'
import { Piece } from './podvizh.js'

// В задании сходка в (-4, 28), но там на карте огороженный огород, поэтому собрались на семь метров западнее, у дороги
const AT = [-9.5, 27.5]; const POND = [[8, -45, 5.4], [-3, -57, -5]]; const NEAR = [[-4.5, 19.5, 5], [-9.4, 27.6, 2]]; const OVER = [[-14, -66, 50], [-4, 26, 0]]
const DIG = 18; const DEEP = 0.85; const HIT = 42 / 59      // сколько секунд копают, на сколько метров уходят в землю, в какой доле круга заступ входит в неё
// гурьба. at: где стоит от середины сходки, back и off: место в строю, walk и stand: как идёт и как стоит, tool: вещь в руках, когда занят делом
const SPADE = { act: 'lopata', walk: 'lopata', stand: 'stoit_lopata' }; const IVORY = '#ffffff'
const GROUP = [
  { who: 'muzhik', ...SPADE, at: [-1.9, 0.9], az: 112, back: 0, off: 0.3, dye: { top: IVORY, low: '#8f9bb8' } }, { who: 'paren', ...SPADE, at: [2.2, 1.3], az: 236, back: 1.7, off: -0.7, late: 1.5, dye: { top: '#e9c9a0' } },
  { who: 'muzhik', ...SPADE, at: [-2.5, -0.9], az: 74, back: 3.2, off: 0.5, dye: { top: '#c9d2e6' } }, { who: 'starik', act: 'pokazyvaet', walk: 'tolpa', stand: 'pokazyvaet', mirror: false, at: [0.3, 2.1], az: 187, back: 1.1, off: 0.8 },
  { who: 'baba', act: 'voda', walk: 'voda', stand: 'zhdet_voda', at: [2.7, -0.5], az: 278, back: 6.4, off: 0.1, dye: { top: IVORY, low: '#a8483e', hat: '#eeb650' } }, { who: 'baba', act: 'tyanut', walk: 'tolpa', stand: 'govorit', mirror: false, tall: 1, at: [-0.9, 2.7], az: 160, back: 4.7, off: -0.7, dye: { top: '#f4e8d0', low: '#5a74a8', hat: '#e05a44' } },
  { who: 'devochka', act: 'lepit', walk: 'idti', stand: 'stoit', at: [-0.7, -1.5], az: 22, back: 5.6, off: 0.8 }, { who: 'malchik', act: 'lepit', walk: 'idti', stand: 'stoit', at: [1.2, -1.1], az: 318, back: 4.2, off: 0.8 }
]
// соседи: подходят из дворов, когда копают посреди деревни
const HOSTS = [{ who: 'baba', stand: 'govorit', dye: { top: '#e8c9bc', low: '#6d8a5c', hat: '#fbf6ea' } }, { who: 'starik', stand: 'stoit' }, { who: 'paren', stand: 'stoit', dye: { top: '#a9bfe0' } }].map(q => ({ act: 'stoit', walk: 'idti', ...q }))
export const CAST = [...GROUP, ...HOSTS].map((m, i) => ({ who: m.who, dye: m.dye, act: m.act, mirror: m.mirror, tall: m.tall, at: AT, az: 0, led: true, late: m.late ?? i * 1.7 }))
const EMPTY = [[0.35, 0.05], [0.9, 0.35]]             // пустые вёдра в траве посреди сходки

const C = [30, 53]; const R = [-42.6, -0.6]
// место у ямы: угол от севера по часовой и расстояние
const by = ([x, y], az, r) => [x + r * Math.sin(az * Math.PI / 180), y + r * Math.cos(az * Math.PI / 180)]
const TOP = [[-10.4, 26.6], [-16, 26], [-21, 20], [-21.5, 10], [-27, 0.5], [-33, 0]]; const DOWN = [[-35.5, -0.8], [-37, -0.7], [-38, -2], [-38.9, -4.2], [-39.7, -5.2], [-41.5, -4], [-42.8, -2.8]]
// near: сколько метров остаётся пройти на глазах; wide: на сколько метров гурьба расходится в стороны; az: куда лицом копают (землю бросают влево и назад, туда и ложится куча); homes: где встать всем восьмерым; ring: где бегают дети; leave и come: откуда смотрим, как уходят и как копают; last: чем кончается
export const ANSWERS = {
  posredi: {
    words: ['Посреди деревни', 'Всем близко'], at: C, r: 11, up: 4, az: 110, heap: { at: by(C, 335, 2.5), size: 1 }, sound: 'posredi', line: 'За водой теперь ходят сюда', near: 13, wide: 0.75,
    way: [[-8.5, 25.8], [-5, 24], [-0.8, 23.7], [4, 25.2], [7.6, 29.5], [6.6, 36.5], [5.3, 40.2], [3.8, 44], [3, 48.5], [4.2, 52], [8, 54.3], [13, 54.9], [18.2, 57], [22.3, 59.4], [25.6, 59], [28.6, 56.6]],
    homes: [by(C, 200, 0.42), by(C, 20, 0.42), by(C, 36, 3.6), by(C, 66, 3.5), by(C, 262, 3.4), by(C, 240, 3.2), by(C, 186, 3.0), by(C, 90, 3.1)],
    hosts: [{ from: [18, 59.5], way: [[18, 59.5], [22, 60], [26, 58.6]], home: by(C, 300, 5.2) }, { from: [26.5, 66], way: [[26.5, 66], [28, 62], [30, 58.4]], home: by(C, 8, 5.4) }, { from: [17.4, 60.8], way: [[17.4, 60.8], [22, 61.2], [28, 60]], home: by(C, 26, 4.9) }],
    leave: NEAR, come: [[38.4, 44.6, 7.0], [30, 53.4, 2.6]], close: [[36.4, 47.4, 5.2], [29.8, 53.3, 2.7]]
  },
  ovrag: {
    words: ['В овраге', 'Там вода ближе'], at: [-41, 1], r: 9, up: 3, az: 205, heap: { at: [-40.2, -0.7], size: 0.86, clay: true }, sound: 'ovrag', line: 'Вода чистая, а земля красная', near: 12, wide: 0.75,
    way: [...TOP, ...DOWN], top: [...TOP, [-35, -1.4]],      // старик, вторая баба и дети остаются наверху
    homes: [by(R, 115, 0.42), by(R, 295, 0.42), [-42.1, 1.3], [-36.3, -3.4], [-45.0, -2.1], [-35.4, -4.7], [-36.6, 3.2], [-35.5, 4.4]], above: [3, 5, 6, 7], hosts: [],
    leave: NEAR, come: [[-45.6, -13.4, -2.7], [-41.4, 0.4, -3.1]], close: [[-45.2, -11.2, -3.1], [-40.0, 0, -2.8]]
  }
}
const PLACES = Object.entries(ANSWERS).map(([key, { words, at, r, up }]) => ({ key, words, at, r, up }))
const EARTH = { dark: 0x5a4636, red: 0xa4512f }
const tall = (r, h) => [[-r, 0, 0], [r, 0, 0], [r, 0, h], [-r, 0, h]]

export class Kolodec {
  constructor (app) {
    this.app = app; this.answers = ANSWERS; const { folk, goods, veil } = app; this.led = folk.led = new Led(folk); [this.group, this.hosts] = [this.led.men.slice(0, GROUP.length), this.led.men.slice(GROUP.length)]; this.first = this.group[0]; this.diggers = this.group.slice(0, 2)
    this.tracks = Object.fromEntries(Object.entries(ANSWERS).map(([k, a]) => [k, new Track(a.way)])); this.above = new Track(ANSWERS.ovrag.top); this.timers = []; this.state = ''; this.sunny = U.uSunC.value.clone(); this.sky = U.uSkyC.value.clone(); this.dusk = 0; this.f = new T.Frustum()
    const piece = (name, shade) => new Piece(goods, name, veil, shade); this.pit = piece('yama'); this.heap = piece('kucha', tall(1.2, 1)); this.clay = piece('kucha_glina', tall(1.2, 1)); this.rows = [0, 1, 2, 3].map(i => piece('venec', i === 3 ? tall(0.85, 0.2) : null))
    this.pails = [piece('vedro', tall(0.17, 0.3)), piece('vedro', tall(0.17, 0.3)), piece('vedro_polnoe', tall(0.17, 0.3))]; this.yoke = piece('koromyslo'); this.toys = piece('igrushki'); this.things = [this.pit, this.heap, this.clay, ...this.rows, ...this.pails, this.yoke, this.toys]; this.reset()
  }

  // ---------------------------------------------------------------- время рассказа. Начали заново: всё, что ждало, забыто
  wait (left) { return new Promise(done => this.timers.push({ left, done })) }
  until (ready) { return new Promise(done => this.timers.push({ ready, done })) }
  fly (view) { if (!this.own) this.app.rig.fly(...view, { calm: this.app.calm }) }
  touched () { this.own = true }
  sound (name) { this.app.zvuk?.scene(name) }

  /** вещь в руках видна только за делом: бадья у колодца, глина у детей */
  hold (m, yes) { m.kit ??= m.parts.slice(); m.parts = yes ? m.kit : m.kit.slice(0, 1) }
  /** плавно перейти от одного занятия на месте к другому */
  change (m, name) { const to = m.head.acts[name]; if (m.rest === to) return; m.act = m.rest; m.rest = to; m.go = 1 }
  send (m, i, o) { m.act = this.app.folk.walk(m, (GROUP[i] || HOSTS[i - GROUP.length]).walk); this.led.send(m, o) }
  place (m, i, at, az) { const q = GROUP[i] || HOSTS[i - GROUP.length]; this.led.put(m, { at, az, walk: q.walk, stand: q.stand }); m.down = 0; if (m.soil) m.soil[0] = EARTH.dark; if (/tyanut|lepit/.test(q.act)) this.hold(m, false) }

  reset () {
    this.timers = []; this.state = 'сходка'; this.own = false; this.answer = null; this.dug = 0; this.laid = 0; this.evening = 0; this.strokes = [0, 0]; for (const q of this.things) q.hide(); for (const m of this.hosts) { m.gone = true; m.task = null }
    GROUP.forEach(({ at: [u, v], az }, i) => this.place(this.group[i], i, [AT[0] + u, AT[1] + v], az)); EMPTY.forEach(([u, v], i) => this.pails[i].stand(AT[0] + u, AT[1] + v, 40 + i * 70, { size: 1.15, up: 0.07 })); this.yoke.stand(AT[0] - 0.4, AT[1] - 0.5, 24, { size: 1.1, up: 0.1 })
  }

  async begin (again = false) {
    const { choice, stage } = this.app; choice.close(true); this.reset(); stage('ask'); this.sound('kolodec'); choice.wait(AT, 7)
    if (!again) { choice.say('Воду носят из пруда'); this.fly(POND); await this.wait(this.app.calm ? 3 : 5.6); this.fly(NEAR); await this.wait(this.app.calm ? 3 : 5.6) }
    choice.cloud(1); this.fly(OVER); await this.wait(again ? 2.4 : 4.2)
    const { key, own } = await choice.ask({ line: 'Вода в пруду мутная. Где копать колодец?', places: PLACES, from: OVER, byDefault: 'posredi', minute: 60, aim: k => this.turnTo(k) }); await this.go(key, own)
  }

  // к чему зритель присматривается, туда поворачиваются все восемь, а мужики перехватывают лопаты
  turnTo (key) { this.group.forEach((m, i) => { const at = [m.pos.x, -m.pos.z]; const to = key ? azimuth(at, ANSWERS[key].at) : GROUP[i].az; this.led.look(m, m.rest === m.head.acts.pokazyvaet && key ? to - 43 : to, 0.08 + (i * 5 % 7) * 0.09); if (i < 3) this.change(m, key ? 'zhdet_lopata' : 'stoit_lopata') }) }

  async go (key, own) {
    const { choice, stage } = this.app; const a = this.answer = ANSWERS[key]; const track = this.tracks[key]; const [cx, cy] = this.spot = key === 'ovrag' ? R : C; this.own = false; this.state = 'собрались'; choice.say(a.words.join('. ')); this.sound(null)
    this.group.forEach((m, i) => { const { back, off } = GROUP[i]; const up = a.above?.includes(i); if (i < 3) m.rest = m.head.acts.zhdet_lopata; this.send(m, i, { track: up ? this.above : track, back, off, home: a.homes[i], az: i < 2 ? a.az : azimuth(a.homes[i], this.spot), wait: 1.2 + back * 0.14 }); if (i === 5) m.rest = m.head.acts.stoit })
    await this.wait(0.9); this.fly(a.leave); await this.wait(2.4); choice.hush(); await this.wait(4.2)
    this.fly(a.come); this.state = 'в пути'; a.hosts.forEach((h, i) => { const m = this.hosts[i]; this.place(m, GROUP.length + i, h.from, 90); this.send(m, GROUP.length + i, { track: new Track(h.way), home: h.home, az: azimuth(h.home, this.spot), wait: 5 + i * 2.2 }) })
    await this.until(() => !this.first.task && !this.diggers[1].task); choice.wait(null); choice.close(); for (const q of [...this.pails, this.yoke]) q.hide(); await this.wait(1.4)

    // копают двое, яма и куча растут
    this.state = 'копают'; this.sound('kopayut'); for (const m of this.diggers) this.change(m, 'kopat'); this.change(this.group[2], 'stoit_lopata'); if (key === 'posredi') this.play(); await this.until(() => this.dug > 0.5); if (a.heap.clay) { for (const m of this.diggers) m.soil[0] = EARTH.red; this.clayKids() }
    await this.until(() => this.dug >= 1); for (const m of this.diggers) this.change(m, 'stoit_lopata'); await this.wait(0.8); this.fly(a.close); await (key === 'posredi' ? this.build(a, cx, cy) : this.climb(a)); this.sound(a.sound); choice.say(own ? a.line : 'Решили там, где всем близко'); this.state = 'готово'; await this.wait(4.4); stage('after', 'А если иначе?')
  }

  // дети носятся вокруг ямы и кучи, потом заглядывают вниз
  play () { const [hx, hy] = this.answer.heap.at; const [x, y] = [(C[0] + hx) / 2, (C[1] + hy) / 2]; const run = (n, from, a, b) => Array.from({ length: n }, (_, i) => { const t = from + i / 8 * Math.PI * 2; const u = a * Math.cos(t); const v = b * Math.sin(t); return [x - 0.423 * u + 0.906 * v, y + 0.906 * u + 0.423 * v] }); for (const i of [6, 7]) { const m = this.group[i]; m.act = this.app.folk.walk(m, 'bezhit'); this.led.send(m, { track: new Track(run(18, i === 6 ? -2.2 : 2.6, 3.4, 2.35)), home: this.answer.homes[i], az: azimuth(this.answer.homes[i], C), wait: 3 + (i - 6) * 0.9, v: 2.1 }) } }

  // посреди деревни: вылезли, венцы ложатся один на другой, и первая баба тянет бадью
  async build (a, cx, cy) {
    const out = [by(C, 226, 2.2), by(C, 60, 2.5)]; this.diggers.forEach((m, i) => { m.rest = m.head.acts.stoit_lopata; const from = [m.pos.x, -m.pos.z]; this.send(m, i, { track: new Track([from, out[i]]), v: 0.8, wait: i * 0.5, az: azimuth(out[i], C) }) }); this.state = 'вылезли'
    await this.until(() => !this.led.walking); this.state = 'сруб'; await this.until(() => this.laid >= 4); const m = this.group[5]; const at = by(C, 225, 0.9); this.pails[2].stand(...by(by(C, 225, 0.45), 135, 0.96), 20, { up: 0.05 }); this.send(m, 5, { track: new Track([[m.pos.x, -m.pos.z], by(C, 236, 2), at]), v: 0.9, az: 45 }); await this.until(() => !m.task && !m.turn); this.hold(m, true); m.late = -U.uTime.value; this.change(m, 'tyanut'); await this.wait(3.6)
  }
  // показалась красная глина: дети сбегают к куче и садятся лепить
  clayKids () { [[6, [-41.0, -3.1]], [7, [-39.9, -3.0]]].forEach(([i, home], n) => { const m = this.group[i]; m.act = this.app.folk.walk(m, 'bezhit'); this.led.send(m, { track: new Track([[m.pos.x, -m.pos.z], [-35.4, 0.4], [-36.8, -0.8], [-37.9, -2], [-38.7, -3.6], [-39.8, -4.1]]), home, az: 196 + n * 24, wait: 0.6 + n * 1.1, v: 1.9 }); this.until(() => !m.task && !m.turn).then(() => { this.hold(m, true); this.change(m, 'lepit'); if (n) this.toys.stand(-40.5, -4.0, 12, { up: 0.1 }) }) }) }
  // в овраге: полные вёдра несут наверх, с передышками
  async climb () {
    const m = this.group[4]; const way = [[m.pos.x, -m.pos.z], ...DOWN.slice(0, -1).reverse(), [-33.4, 0.2]]
    for (const [from, to] of [[0, 4], [3, 6], [5, 8]]) { const part = way.slice(from, to); part[0] = [m.pos.x, -m.pos.z]; this.send(m, 4, { track: new Track(part), v: 0.74 }); await this.until(() => !m.task); if (to < 8) await this.wait(2) }
  }
  /** зритель передумал смотреть: день возвращается, люди остаются, где были */
  end () { this.timers = []; this.app.choice.close(); this.state = 'вышли'; this.evening = 0; this.sound(null); this.app.stage('free') }

  // ---------------------------------------------------------------- каждый кадр
  dig (dt) {
    const a = this.answer; if (!a) return; if (this.state === 'копают') { this.dug = Math.min(1, this.dug + dt / DIG); this.evening = Math.max(this.evening, 0.25 + 0.75 * this.dug) } const [x, y] = this.spot; const t = U.uTime.value
    for (const [i, m] of this.diggers.entries()) {      // кто отошёл от середины, поднимается к краю
      m.down = DEEP * smooth(0, 1, this.dug) * (1 - smooth(0.5, 1.35, Math.hypot(m.pos.x - x, m.pos.z + y))); if (this.state !== 'копают') continue; const n = Math.floor((t + m.late) / m.head.acts.kopat.time - HIT); if (n !== this.strokes[i]) { this.strokes[i] = n; this.app.zvuk?.once('zastup', [x, y]) }
    }
    if (this.dug <= 0) return; const grow = Math.sqrt(this.dug); this.pit.stand(x, y, 30, { size: 0.35 + 0.65 * smooth(0, 0.55, this.dug), tall: 0.4 + 0.6 * this.dug }); const { at, size, clay } = a.heap
    // в овраге сверху чёрная земля, под ней красная: вторая куча вырастает поверх первой
    const up = -0.12; if (!clay || this.dug < 0.95) this.heap.stand(...at, 70, { size: size * (0.3 + 0.7 * (clay ? Math.min(grow, 0.72) : grow)), tall: size * (clay ? Math.min(grow, 0.6) : grow) * 0.95, up }); else this.heap.hide(); if (clay && this.dug > 0.42) { const k = Math.sqrt((this.dug - 0.42) / 0.58); this.clay.stand(...at, 150, { size: size * (0.45 + 0.62 * k), tall: size * (0.35 + 0.75 * k), up }) }
    if (this.state === 'сруб') this.laid = Math.min(4, this.laid + dt / 1.25); this.rows.forEach((q, i) => { const k = this.laid - i; if (k <= 0) { q.hide(); return } const drop = 1 - smooth(0, 0.45, k); q.stand(x, y, 45, { size: 0.91, up: 0.02 + i * 0.2 + 0.7 * drop * drop, dark: 1 }) })
  }
  seen () { const c = this.app.camera; this.f.setFromProjectionMatrix(m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const p = ball.center.copy(this.first.pos); const { land } = this.app; p.y = land.height(p.x, p.z) + 1.4; if (!this.f.intersectsSphere(ball) || c.position.distanceTo(p) > 95) return false
    for (let i = 1; i < 24; i++) { tint.copy(c.position).lerp(p, i / 24); if (land.height(tint.x, tint.z) > tint.y) return false } return true }      // за склоном тоже не видно
  step (dt) {
    for (const q of this.timers.slice()) { if (q.left !== undefined) q.left -= dt; if (q.left !== undefined ? q.left <= 0 : q.ready()) { this.timers.splice(this.timers.indexOf(q), 1); q.done() } }
    this.led.step(dt); if (this.state === 'в пути' && this.first.task && !this.seen()) this.led.skip(this.answer.near)      // дорога длинная: пока их не видно, они проходят её
    this.dig(dt); for (const q of this.things) q.far(this.app.camera.position); if (/собрались|в пути/.test(this.state)) { const a = U.uAsk.value[4]; a.x = this.first.pos.x; a.y = this.first.pos.z }
    // за эту минуту солнце клонится к вечеру: свет теплеет и густеет, тени стоят
    if (this.dusk !== this.evening) { this.dusk += clamp(this.evening - this.dusk, -dt / 2.5, dt / 6); const k = smooth(0, 1, this.dusk); U.uSunC.value.copy(this.sunny).multiply(tint.set(1 + 0.02 * k, 1 - 0.20 * k, 1 - 0.46 * k)); U.uSkyC.value.copy(this.sky).multiply(tint.set(1, 1 - 0.08 * k, 1 - 0.06 * k)) }
  }
}
const m4 = new T.Matrix4(); const ball = new T.Sphere(V(0, 0, 0), 5); const tint = V(1, 1, 1)

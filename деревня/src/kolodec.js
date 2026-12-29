// «Где копать колодец», май 1800 года. Задание: РЕШЕНИЯ-1800.md, показ после ответа переделан по слову Андрея 24 декабря 2026: работу не показываем, её слышно, пока камера смотрит в небо (nebo.js), а внизу уже вечер и готовый колодец.
// Метры карты: x на восток, y на север. Новому выбору хватит такого же файла: сходка, два-четыре места и для каждого итог (люди, вещи, земля, откуда смотрим).
import { T, U, V, clamp, smooth } from './core.js'
import { Led, azimuth } from './led.js'
import { Fires } from './ogon.js'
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
// лесенка из оврага: одна вещь, lesenka в prep/veshchi.py, long и high те же, что там. at: нижний конец, up: насколько он выше воды в пруду нуля карты, deg: куда ведёт
const LADDER = { at: [-42.1, -6.3], deg: 24.3, long: 5.6, high: 5.1, steps: 17 }
const rung = i => { const a = LADDER.deg * Math.PI / 180; const d = (i + 0.5) / LADDER.steps; return { at: [LADDER.at[0] + Math.cos(a) * LADDER.long * d, LADDER.at[1] + Math.sin(a) * LADDER.long * d], up: LADDER.high * d + 0.04 } }
// костерок в овраге: к вечеру у него сидят те, кто копал. Горит, только когда деревня живая, а не страница
const HEARTH = [-44.5, -2.9]
// Итог. men: по порядку GROUP и HOSTS, где кто стоит, куда смотрит и как; null: его здесь нет. things: вещь, место, поворот, размер. soil: вытоптанная земля. view: откуда смотрим
export const ANSWERS = {
  posredi: {
    words: ['Посреди деревни', 'Вода у каждого порога,', 'но копать глубоко и долго'], at: C, r: 11, up: 4, sound: 'posredi', line: 'Вода теперь рядом, а бабы ходят за ней всё так же по часу', view: [[45.2, 46.2, 5.6], [33.5, 57, 4.9]],
    men: [{ at: by(C, 14, 2.3), az: 196 }, { at: by(C, 78, 2.7), az: 262 }, { at: by(C, 338, 2.6), az: 150 }, { at: by(C, 296, 2.7), az: 122, stand: 'govorit' }, { at: by(C, 112, 4.3), az: 235 }, { at: by(C, 214, 1.75), az: 262, stand: 'govorit' }, { at: by(C, 176, 2.5), az: 338 }, { at: by(C, 190, 3.2), az: 6 }, { at: by(C, 236, 2.55), az: 95 }, { at: by(C, 282, 3.6), az: 100 }, { at: by(C, 316, 4.4), az: 130 }],
    things: [['kolodec', C, 225], ['koryto', by(C, 142, 3.3), 38, 0.86], ['vedro_polnoe', by(C, 205, 1.22), 20, 1.1, 0.58], ['vedro', by(C, 246, 1.24), 80, 1.1, 0.58], ['kucha', by(C, 322, 5.2), 70, 0.7, -0.1]],
    soil: [[33.6, 57, 2.9, 2.9, 0, 0.8], [30.6, 58.6, 3, 0.9, 2.6, 0.6], [35.4, 52.8, 3.4, 0.9, -1.1, 0.6]], box: [33.6, 57, 0.95, 0.95, 1.2, 0.785]
  },
  ovrag: {
    words: ['В овраге', 'Вода близко, выкопают быстро,', 'но носить в гору каждый день'], at: [-41, 1], r: 9, up: 3, sound: 'ovrag', line: 'Вода чистая, а вёдра от здешней глины красные', view: [[-46.6, -15.0, -1.3], [-40.9, -1.4, -3.0]],
    men: [{ at: [-45.75, -2.15], az: 122, stand: 'sidit', bare: true }, { at: by(R, 78, 1.75), az: 215, stand: 'govorit', bare: true }, { at: [-43.05, -3.0], az: 268, stand: 'sidit', bare: true }, { at: [-45.1, -1.5], az: 150, stand: 'sidit' }, { rung: 9, az: 65.7 }, { at: by(R, 124, 1.75), az: 318, stand: 'govorit' }, { at: [-45.95, -3.35], az: 74, stand: 'lepit' }, { at: [-45.45, -4.15], az: 40, stand: 'lepit' }, null, null, null],
    things: [['kolodec_ovrag', R, 262], ['kucha_glina', [-39.9, 0.2], 150, 1.35, -0.12], ['syrec', [-41.0, -3.1], 24], ['brevno', [-45.43, -1.83], 135 + 180], ['brevno', [-43.0, -3.05], 182, 0.85], ['golovni', HEARTH, 20, 0.8], ['lopata', [-40.7, -0.9], 200], ['lopata', [-40.4, -0.3], 150, 0.96], ['vedro_polnoe', by(R, 158, 1.9), 20, 1, 0.12], ['vedro', by(R, 176, 2.1), 80, 1, 0.12]], steps: true, fire: HEARTH,
    soil: [[-42.4, -1.2, 3.2, 2.8, 0, 0.9, CLAY], [-39.6, -5.2, 3.3, 1.0, 0.424, 0.85, CLAY], [-36.0, -3.4, 1.7, 0.9, 0.45, 0.8, CLAY], [-34.0, -2.0, 2.0, 0.7, 0.75, 0.6, CLAY], [-44.5, -2.9, 1.9, 1.6, 0.3, 0.8, '96,74,58'], [-45.7, -10.6, 1.7, 3.2, -0.45, 0.9, CLAY], [-43.6, -5.6, 2.0, 3.4, -0.35, 0.9, CLAY]], box: [-42.6, -0.6, 0.95, 0.95, 1.7, 0]
  }
}
// когда слышны удары заступа, пока деревни не видно, и когда плеснёт вода: секунды перехода
const DIG = [0.5, 0.95, 1.6, 2.05, 2.75, 3.3, 4]; const WATER = 4.2
const PLACES = Object.entries(ANSWERS).map(([key, { words, at, r, up }]) => ({ key, words, at, r, up }))
// от чего ложится тень: сама вещь коробкой, у журавля ещё столб и жердь
const tall = (r, h) => [[-r, 0, 0], [r, 0, 0], [r, 0, h], [-r, 0, h]]; const pole = ([x0, z0], [x1, z1], r) => { const l = Math.hypot(x1 - x0, z1 - z0); const u = -(z1 - z0) / l * r; const v = (x1 - x0) / l * r; return [[x0 - u, 0, z0 - v], [x0 + u, 0, z0 + v], [x1 + u, 0, z1 + v], [x1 - u, 0, z1 - v]] }
const SHADE = { kolodec: [...tall(0.95, 1.1), ...pole([-3.1, 0], [-3.05, 4.5], 0.17), ...pole([-6.4, 2], [-3.1, 4.3], 0.12), ...pole([-3.1, 4.3], [0, 6.4], 0.08)], kolodec_ovrag: [...tall(0.95, 0.85), [0, -1.1, 0], [0, 1.2, 0], [0, 1.2, 1.6], [0, -1.1, 1.6]], koryto: tall(1.3, 0.75), kucha: tall(1.2, 1), kucha_glina: tall(1.2, 1), syrec: tall(1, 0.5), vedro: tall(0.17, 0.3), vedro_polnoe: tall(0.17, 0.3) }

export class Kolodec {
  constructor (app) {
    this.app = app; this.answers = ANSWERS; const { folk, goods, veil } = app; this.led = folk.led = new Led(folk); this.men = this.led.men; this.group = this.men.slice(0, GROUP.length); this.timers = []; this.state = ''
    this.carriers = folk.men.filter(m => !m.led && m.act === m.head.acts.voda); const piece = name => new Piece(goods, name, veil, SHADE[name]); this.pails = [piece('vedro'), piece('vedro')]; this.yoke = piece('koromyslo')
    this.ends = Object.fromEntries(Object.entries(ANSWERS).map(([k, a]) => [k, a.things.map(([name, at, deg, size = 1, up = 0]) => ({ q: piece(name), at, deg, size, up }))])); this.ladder = piece('lesenka'); this.fire = new Fires(app.scene); this.warm = 0
    this.things = [...this.pails, this.yoke, ...Object.values(this.ends).flat().map(e => e.q), this.ladder]; this.reset()
  }

  // ---------------------------------------------------------------- время рассказа. Начали заново: всё, что ждало, забыто
  wait (left) { return new Promise(done => this.timers.push({ left, done })) }
  until (ready) { return new Promise(done => this.timers.push({ ready, done })) }
  fly (view, long) { this.app.rig.fly(...view, { calm: this.app.calm, long }) }
  sound (name) { this.app.zvuk?.scene(name) }

  /** вещь в руках видна только за делом: глина у детей */
  hold (m, yes) { m.kit ??= m.parts.slice(); m.parts = yes ? m.kit : m.kit.slice(0, 1) }
  /** плавно перейти от одного занятия на месте к другому */
  change (m, name) { const to = m.head.acts[name]; if (m.rest === to) return; m.act = m.rest; m.rest = to; m.go = 1 }
  place (m, i, at, az, stand, lift = 0) { const q = GROUP[i] || HOSTS[i - GROUP.length]; this.led.put(m, { at, az, walk: q.act === 'voda' || q.act === 'lopata' ? q.act : 'tolpa', stand: stand || q.stand, lift }); if (q.act === 'lepit') this.hold(m, stand === 'lepit'); if (q.act === 'lopata') this.hold(m, true) }

  // вытоптать землю у колодца или вернуть траву
  wear (a) { const { land, view, rig } = this.app; if (!a && !this.worn) return; this.grass ??= land.cn.slice(); land.cn.set(this.grass); this.worn = !!a; for (const [x, y, hu, hv, t] of a?.soil || []) land.trample(x, y, hu * 0.8, hv * 0.8, t, 0); view.wear(a?.soil || []); rig.extra(a ? [((q, h) => [q[0], q[1], h - 0.5, h + q[4], q[2], q[3], q[5]])(a.box, land.height(a.box[0], -a.box[1]))] : []) }

  reset () {
    this.app.page?.tidy(); this.timers = []; this.state = 'сходка'; this.answer = null; for (const q of this.things) q.hide(); for (const m of this.men) { m.gone = true; m.task = null } for (const m of this.carriers) m.gone = false; if (this.app.rig) this.wear(null)
    GROUP.forEach(({ at: [u, v], az }, i) => this.place(this.group[i], i, [AT[0] + u, AT[1] + v], az)); EMPTY.forEach(([u, v], i) => this.pails[i].stand(AT[0] + u, AT[1] + v, 40 + i * 70, { size: 1.15, up: 0.07 })); this.yoke.stand(AT[0] - 0.4, AT[1] - 0.5, 24, { size: 1.1, up: 0.1 })
  }

  /** shown: подводку уже показал фильм года (filmy.js) */
  async begin (again = false, shown = false) {
    const { choice, stage, nebo, page } = this.app; choice.close(true); choice.say(''); stage('ask'); this.sound(null); page.prepare().catch(e => console.error(e))
    // колодец уже стоит: день возвращаем так же, через небо
    if (this.worn) { again = true; this.state = 'назад'; await nebo.go({ to: OVER, swap: [() => this.reset()], evening: 0, pace: 1.35 }).seen; this.sound('kolodec'); choice.wait(AT, 7) } else {
      nebo.evening = 0; this.reset(); this.sound('kolodec'); choice.wait(AT, 7)
      if (!again && !shown) { choice.say('Воду носят из пруда'); this.fly(POND); await this.wait(this.app.calm ? 3 : 5.6); this.fly(NEAR); await this.wait(this.app.calm ? 3 : 5.6) }
    }
    choice.cloud(1); if (!nebo.on) this.fly(OVER); await this.wait(again ? 1.6 : 4.2)
    const { key, own } = await choice.ask({ line: 'Вода в пруду мутная. Где копать колодец?', places: PLACES, from: OVER, glow: true, byDefault: 'posredi', minute: 60, aim: k => this.turnTo(k) }); await this.go(key, own)
  }

  // к чему зритель присматривается, туда поворачиваются все восемь, а мужики перехватывают лопаты
  turnTo (key) { this.group.forEach((m, i) => { const at = [m.pos.x, -m.pos.z]; const to = key ? azimuth(at, ANSWERS[key].at) : GROUP[i].az; this.led.look(m, m.rest === m.head.acts.pokazyvaet && key ? to - 43 : to, 0.08 + (i * 5 % 7) * 0.09); if (i < 3) this.change(m, key ? 'zhdet_lopata' : 'stoit_lopata') }) }

  // ответ дан: камера уходит в небо, снизу слышно, как копают, а когда опускается, колодец уже стоит
  async go (key, own) {
    const { choice, stage, nebo } = this.app; const a = this.answer = ANSWERS[key]; this.state = 'ответ'; choice.wait(null); choice.say(''); const { page } = this.app; if (!page.has(1800, key)) this.sound('kopayut'); await this.wait(0.45); choice.close(); this.state = 'небо'
    if (await page.tell(this, key, { jobs: this.settle(key), view: a.view, ear: a.at === C ? C : R })) { this.state = 'готово'; await this.wait(2.5); stage('after', 'А если иначе?'); return }
    const dig = () => this.app.zvuk?.once('zastup', [...a.at === C ? C : R]); const way = nebo.go({ to: a.view, ear: a.at === C ? C : R, evening: 1, swap: this.settle(key), cues: [...DIG.map(t => [t, dig]), [WATER, () => this.sound(a.sound)]] })
    await way.seen; this.state = 'готово'; choice.say(own ? a.line : 'Решили там, где всем близко'); await way.done; await this.wait(6); stage('after', 'А если иначе?')
  }

  /** готовый итог: вечер, колодец, люди вокруг. Четыре дела, по одному за кадр: разом была бы заминка */
  settle (key) {
    const a = ANSWERS[key]; const { land } = this.app; const foot = land.height(LADDER.at[0], -LADDER.at[1]) + 0.05
    return [
      () => { for (const q of [...this.pails, this.yoke]) q.hide(); for (const m of this.carriers) m.gone = true; this.men.forEach((m, i) => { const q = a.men[i]; if (!q) { m.gone = true; return } const s = q.rung && rung(q.rung); const at = s ? s.at : q.at; this.place(m, i, at, q.az, q.stand, s ? foot + s.up - land.height(at[0], -at[1]) : 0); if (q.bare) this.hold(m, false) }) },
      () => { for (const { q, at, deg, size, up } of this.ends[key]) q.stand(...at, deg, { size, up }) },
      () => { if (!a.steps) return; const t = LADDER.deg * Math.PI / 180; this.ladder.pose(V(LADDER.at[0], foot, -LADDER.at[1]), V(Math.cos(t), 0, -Math.sin(t)), V(-Math.sin(t), 0, -Math.cos(t)), V(0, 1, 0)) },
      () => this.wear(a)
    ]
  }

  /** зритель передумал смотреть: день возвращается, люди остаются, где были */
  end () { this.app.nebo.stop(); this.timers = []; this.app.choice.close(); this.state = 'вышли'; if (!this.worn) this.app.nebo.evening = 0; this.sound(null); this.app.stage('free') }

  step (dt) {
    for (const q of this.timers.slice()) { if (q.left !== undefined) q.left -= dt; if (q.left !== undefined ? q.left <= 0 : q.ready()) { this.timers.splice(this.timers.indexOf(q), 1); q.done() } }
    this.led.step(dt); for (const q of this.things) q.far(this.app.camera.position); this.burn(dt)
  }

  // пока идёт живая страница, огни держит она (stranica.js), костёр ждёт
  burn (dt) {
    const at = this.worn && this.answer?.fire; const { page, nebo, land } = this.app; const want = at && !page?.on ? clamp(nebo.evening) : 0; if (!want && !this.warm) return
    this.warm = want > this.warm ? Math.min(want, this.warm + dt * 0.5) : Math.max(want, this.warm - dt * 1.5); const k = this.warm; if (at) this.fire.set(0, { at: [...at, land.height(at[0], -at[1]) + 0.10], color: [1, 0.44, 0.14], reach: 8 }); this.fire.set(0, { power: 5.5 * k, flame: 0.62 * k, halo: 2.6 * k, glow: 0.5 }); this.fire.step(U.uTime.value)
  }
  gone () { this.fire.gone() }
}

// «Пленные у ворот», декабрь 1812 года. Задание: РЕШЕНИЯ-1812.md. Устроено так же, как kolodec.js: два вида, вопрос, камера уходит в небо, внизу уже синие сумерки и готовый итог. Ходьбы в показе нет.
// Отличие от задания: двенадцать сидят не у (110, 24), а у самого поворота к деревне, в пятнадцати метрах от ворот. Оттуда ворот не видно за бугром, а здесь всё в одном кадре.
// Метры карты: x на восток, y на север
import { U } from './core.js'
import { Led, azimuth } from './led.js'
import { Piece } from './podvizh.js'

const GATE = [80, -21]; const AT = [96.6, -20.4]; const NEAR = [[109.4, -29.6, 2.7], [96.4, -20.2, 1.6]]; const FIVE_ = [[91.4, -27.4, 2.3], [81.4, -20.8, 1.25]]; const OVER = [[126, -106, 17], [80, -34, 2]]
// двенадцать у обочины, в ряд вдоль дороги, между ними проход к воротам. Семеро сели, пятеро ещё стоят
const ROW = [[98.5, -14.6], [98.0, -15.7], [98.3, -16.8], [97.3, -17.7], [97.5, -18.8], [96.7, -19.5], [96.0, -21.9], [96.4, -22.9], [95.5, -23.7], [95.7, -24.8], [94.8, -25.6], [95.1, -26.8]]
const HOW = ['sneg', 'sneg_1', 'greetsya', 'stoit', 'sneg', 'sneg', 'sneg_1', 'greetsya', 'greetsya', 'sneg', 'stoit', 'sneg']; const TURN = [102, 78, 200, 330, 96, 118, 84, 205, 20, 70, 262, 108]; const LOOK = [0, 1, 1, 2, 4, 2, 0, 3, 4, 3, 1, 2]
const TWELVE = ROW.map((at, i) => ({ who: i % 3 === 1 || i === 0 ? 'plennyi' : 'plennyi_b', act: HOW[i], at, az: TURN[i], look: LOOK[i], kiver: i === 0, sneg: /^sneg/.test(HOW[i]) ? 0.7 : 0.4, mirror: i % 2 > 0, late: i * 2.3 }))
// пятеро у ворот. Баба держит каравай
const FIVE = [{ who: 'muzhik', act: 'stoit', at: [82.8, -19.4], az: 96 }, { who: 'starik', act: 'stoit', at: [82.2, -20.7], az: 90, late: 3 }, { who: 'baba', act: 'stoit_hleb', at: [83.1, -22.0], az: 86, late: 1, dye: { hat: '#d84a3a' } }, { who: 'paren', act: 'greetsya', at: [82.0, -23.3], az: 80, late: 4 }, { who: 'malchik', act: 'stoit', at: [83.7, -20.6], az: 92, late: 2 }].map(m => ({ ...m, mirror: false, sneg: 0.25 }))
// есть только в итогах: выживший в мужицком тулупе и мальчик на лавке, баба у чужого крыльца, тот, кто остался у дороги
const LATER = [{ who: 'starik', act: 'sidit', dye: { hair: '#6a4a34', top: '#d9b888' }, bench: 0.36, late: 1 }, { who: 'malchik', act: 'sidit', bench: false, late: 4 }, { who: 'baba', act: 'stoit', dye: { hat: '#3a3436', top: '#8a7a6c' }, late: 2 }, { who: 'plennyi_b', act: 'sneg', look: 4, sneg: 0.95, mirror: false, late: 0 }]
export const CAST = [...TWELVE, ...FIVE, ...LATER].map((m, i) => ({ az: 0, at: AT, late: i * 1.7, ...m, led: true }))

const SNOWMAN = [64.4, -4.5]; const LAST = [97.8, -14.6]      // снежная баба стоит в THINGS; тот, кто остался
// Итоги. twelve, five, later: кто где стоит, по порядку; null: его здесь нет. things: вещь, место, поворот, размер, выше земли. empty: на улице ни души
export const ANSWERS = {
  пустить: {
    words: ['Пустить в избы', 'До утра доживут все,', 'но с ними войдёт и зараза'], at: [45, -42], r: 12, up: 7, ear: [60, -4], sound: 'pustit', line: 'Пленные дожили до весны. Хозяин крайней избы не дожил', view: [[58.6, -18.6, 3], [66, -3.4, 1.4]],
    later: [{ at: [60.2, -6.6], az: 160 }, { at: [60.88, -6.36], az: 170 }, { at: [71.9, -6.9], az: 352 }], things: [['kiver', SNOWMAN, -60, 1.75, 1.80], ['kryshka', [72.5, -4.15], -131, 1], ['lapnik', [70.0, -5.3], 56, 1, 0.05]]
  },
  закрыть: {
    words: ['Закрыть ворота', 'В деревне никто не заболеет,', 'но ночь будет морозной'], at: GATE, r: 7.5, up: 4, ear: [90, -21], sound: 'vorota', line: 'В деревне все здоровы', view: [[108.6, -23.4, 2.6], [90, -20.4, 0.9]], empty: true, shut: true,
    things: [['kiver', ROW[5], 160, 1.05, 0.42], ...ROW.map((at, i) => ['bugorok', at, 60 + i * 47 % 80, 0.92 + (i * 7 % 5) * 0.05])]
  },
  проводить: {
    words: ['Дать хлеба и проводить', 'Сильные дойдут до ночлега,', 'а слабых никто не понесёт'], at: [87.4, -75], r: 10, up: 3, ear: [98, -30], sound: 'hleb', line: 'Одиннадцать дошли до ночлега', view: [[103.4, -5.4, 2.2], [98.4, -24, 0.6]], empty: true,
    twelve: Array.from({ length: 11 }, (_, i) => ({ at: [93.4 - i * 0.62 + (i * 7 % 5 - 2) * 0.55, -60.5 - i * 1.55 + (i * 3 % 4) * 0.4], az: 200 + (i * 37 % 30) - 15, stand: 'stoit' })), later: [null, null, null, { at: LAST, az: 172 }], things: [['kiver', [97.0, -15.3], 200, 1.05], ['hleb', [98.5, -15.2], 20, 1.15, 0.02]]
  }
}
const PLACES = Object.entries(ANSWERS).map(([key, { words, at, r, up }]) => ({ key, words, at, r, up }))
const wall = (x0, x1, y, h) => [[x0, y, 0], [x1, y, 0], [x1, y, h], [x0, y, h]]; const post = y => [[0, y - 0.13, 0], [0, y + 0.13, 0], [0, y + 0.13, 2.35], [0, y - 0.13, 2.35]]
const SHADE = { vorota: [...post(-2.6), ...post(2.6)], bugorok: [[-0.5, 0, 0], [0.8, 0, 0], [0.3, 0, 0.46], [-0.26, 0, 0.46]], kryshka: [[0, -0.3, 0], [0, 0.3, 0], [-0.3, 0.3, 1.9], [-0.3, -0.3, 1.9]] }

export class Plennye {
  constructor (app) {
    this.app = app; this.answers = ANSWERS; this.cast = TWELVE; const { folk, goods, veil } = app; this.led = folk.led = new Led(folk); const men = this.men = this.led.men; this.twelve = men.slice(0, 12); this.five = men.slice(12, 17); this.later = men.slice(17); this.timers = []; this.state = ''; this.others = folk.men.filter(m => !m.led)
    const piece = (name, shade = SHADE[name]) => new Piece(goods, name, veil, shade); this.gates = { open: piece('vorota_otkryty', SHADE.vorota), shut: piece('vorota_zakryty', SHADE.vorota) }
    const pool = {}; for (const { things } of Object.values(ANSWERS)) { const n = {}; for (const [name] of things) { n[name] = (n[name] || 0) + 1; pool[name] ??= []; if (pool[name].length < n[name]) pool[name].push(piece(name)) } } this.pool = pool
    this.things = [...Object.values(this.gates), ...Object.values(pool).flat()]; this.reset()
  }

  // ---------------------------------------------------------------- время рассказа. Начали заново: всё, что ждало, забыто
  wait (left) { return new Promise(done => this.timers.push({ left, done })) }
  up ([p, t]) { const h = ([x, y, z]) => [x, y, Math.max(this.app.land.height(x, -y), this.app.land.water) + z]; return [h(p), h(t)] }      // высоты у видов от земли
  fly (view, long) { this.app.rig.fly(...this.up(view), { calm: this.app.calm, long }) }

  put (m, o, q) { if (!q) { m.gone = true; return } this.led.put(m, { at: q.at, az: q.az, walk: 'idti', stand: q.stand || o.act, lift: q.lift }) }
  gate (shut) { this.gates.open.hide(); this.gates.shut.hide(); this.gates[shut ? 'shut' : 'open'].stand(...GATE, 0) }
  /** улица: кто живёт своей жизнью. empty: ни души, иначе не видно только тех, кто ходит */
  street (on, empty = false) { for (const m of this.others) m.gone = !on && (empty || !!m.way); if (this.app.teams) this.app.teams.hush = !on }

  reset () {
    this.app.page?.tidy(); this.timers = []; this.state = 'у ворот'; this.answer = null; for (const q of this.things) q.hide(); this.gate(false); this.street(true)
    this.twelve.forEach((m, i) => this.put(m, TWELVE[i], TWELVE[i])); this.five.forEach((m, i) => this.put(m, FIVE[i], FIVE[i])); for (const m of this.later) m.gone = true
  }

  /** shown: подводку уже показал фильм года (filmy.js) */
  async begin (again = false, shown = false) {
    const { choice, stage, nebo, teams, page } = this.app; choice.close(true); choice.say(''); stage('ask'); page.prepare().catch(e => console.error(e)); const t = U.uTime.value
    // партия уже прошла мимо и уходит за плотину
    if (teams) { const s = teams.party(t, 0); if (s < 596 || s > 720) teams.lead(604, t) }
    if (this.answer) { again = true; this.state = 'назад'; await nebo.go({ to: this.up(OVER), swap: [() => this.reset()], evening: 0, pace: 1.35 }).seen; choice.wait(AT, 8) } else {
      nebo.evening = 0; this.reset(); choice.wait(AT, 8)
      if (!again && !shown) { choice.say('Двенадцать пленных отстали от своих'); this.fly(NEAR); await this.wait(this.app.calm ? 3.5 : 6.6); choice.say('До темноты час'); this.fly(FIVE_); await this.wait(this.app.calm ? 3 : 5.2) }
    }
    this.chant(); choice.cloud(1); if (!nebo.on) this.fly(OVER); await this.wait(again ? 1.6 : 4.2)
    const { key, own } = await choice.ask({ line: 'Двенадцать пленных замерзают у дороги. Что сделает деревня?', places: PLACES, from: this.up(OVER), glow: true, byDefault: 'пустить', minute: 60, aim: k => this.turnTo(k) }); await this.go(key, own)
  }

  /** музыка под вопросом: идёт дальше с фильма, только тише, а спросили заново, вступает сначала */
  chant () { this.app.chant?.('in', () => {}) }
  /** звук включили, пока вопрос уже на экране */
  heard () { if (this.app.choice.on && this.state === 'у ворот') this.chant() }

  // к чему зритель присматривается, туда поворачиваются пятеро у ворот. Пленным всё равно
  turnTo (key) { this.five.forEach((m, i) => { const at = [m.pos.x, -m.pos.z]; this.led.look(m, key && key !== 'закрыть' ? azimuth(at, ANSWERS[key].at) + (i - 2) * 6 : FIVE[i].az, 0.08 + (i * 3 % 5) * 0.11) }) }

  // ответ дан: камера уходит в небо, снизу слышно, что решили, а когда опускается, всё уже случилось
  async go (key, own) {
    const { choice, stage, nebo } = this.app; const a = this.answer = ANSWERS[key]; this.state = 'ответ'; choice.wait(null); choice.say(''); await this.wait(0.45); choice.close(); this.state = 'небо'
    if (await this.app.page.tell(this, key, { jobs: this.settle(key), view: this.up(a.view), ear: a.ear })) { this.state = 'готово'; await this.wait(2.5); stage('after', 'А если иначе?'); return }
    const way = nebo.go({ to: this.up(a.view), ear: a.ear, evening: 1, swap: this.settle(key), cues: [[0.4, () => this.app.zvuk?.once(a.sound)]] })
    await way.seen; this.state = 'готово'; choice.say(own ? a.line : 'Одна изба открыла, за ней остальные'); await way.done; await this.wait(7); stage('after', 'А если иначе?')
  }

  /** готовый итог, по одному делу за кадр */
  settle (key) {
    const a = ANSWERS[key]; const used = {}
    return [
      () => { this.street(false, a.empty); for (const m of this.others) if (m.who === 'malchik' && Math.hypot(m.home?.[0] - SNOWMAN[0], m.home?.[1] - SNOWMAN[1]) < 4) m.gone = true; this.twelve.forEach((m, i) => this.put(m, TWELVE[i], a.twelve?.[i])); this.five.forEach(m => { m.gone = true }); this.later.forEach((m, i) => this.put(m, LATER[i], a.later?.[i])) },
      () => { this.gate(a.shut); for (const [name, at, deg, size = 1, up = 0] of a.things) { const i = used[name] = (used[name] ?? -1) + 1; this.pool[name][i].stand(...at, deg, { size, up }) } }
    ]
  }

  /** зритель передумал смотреть: день возвращается, люди остаются, где были */
  end () { this.app.nebo.stop(); this.timers = []; this.app.choice.close(); this.state = 'вышли'; if (!this.answer) this.app.nebo.evening = 0; this.app.stage('free') }

  step (dt) { for (const q of this.timers.slice()) { q.left -= dt; if (q.left <= 0) { this.timers.splice(this.timers.indexOf(q), 1); q.done() } } this.led.step(dt); for (const q of this.things) q.far(this.app.camera.position) }
}

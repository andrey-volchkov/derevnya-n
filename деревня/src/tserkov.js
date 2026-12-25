// «Церковь обветшала», май 1861 года: воля объявлена, барин за деревню больше не платит, общих денег хватит на одно. Задание: ТЗ, раздел про 1861 год, и РЕШЕНИЯ.md.
// Устроено как plennye.js: сход у церкви, вопрос, камера уходит в небо, живая страница (listy.js), камера отходит к готовому итогу. Метры карты: x на восток, y на север.
import { V } from './core.js'
import { Led, azimuth } from './led.js'
import { Piece } from './podvizh.js'
import { look as years } from './years.js'

const AT = [-9.6, 81.5]; const NEAR = [[-5.4, 67.8, 2.2], [-15, 88, 3]]; const OVER = [[72, 74, 40], [-14, 86, 4]]
// сход: стоят неровным кругом у дороги к церковным воротам. at: где стоит от середины
const GROUP = [
  { who: 'starik', act: 'pokazyvaet', at: [-1.9, 1.6], az: 128, mirror: false, dye: { top: '#e6dcc6' } }, { who: 'muzhik', act: 'govorit', at: [0.9, 2.2], az: 205, dye: { top: '#f0e6d2', low: '#6f7690' } },
  { who: 'muzhik', act: 'stoit', at: [2.4, 0.4], az: 268, dye: { top: '#c9d2e6' } }, { who: 'baba', act: 'stoit', at: [1.7, -1.7], az: 318, dye: { top: '#f4e8d0', low: '#a8483e', hat: '#eeb650' } },
  { who: 'paren', act: 'stoit', at: [-0.5, -2.4], az: 8, dye: { top: '#e9c9a0' } }, { who: 'baba', act: 'govorit', at: [-2.5, -1.0], az: 62, dye: { top: '#efe2d8', low: '#4f6f5a', hat: '#e05a44' } },
  { who: 'muzhik', act: 'bez_shapki', at: [-3.2, 0.5], az: 92, dye: { top: '#e2c8b0' } }, { who: 'malchik', act: 'stoit', at: [3.0, 2.3], az: 238 }
]
// есть только на страницах и в итогах: богомазы на лесах, приезжие, ученики, те, кто привёл лошадь
const LATER = [{ who: 'muzhik', act: 'pokazyvaet', mirror: true, dye: { top: '#e9e0cc', low: '#5a5a66' } }, { who: 'paren', act: 'stoit', dye: { top: '#d8c39a' } }, { who: 'muzhik', act: 'bez_shapki', dye: { top: '#d9cdb6' } }, { who: 'baba', act: 'stoit', dye: { hat: '#c98a34', top: '#efe2d8' } }, { who: 'starik', act: 'stoit' }, { who: 'devochka', act: 'stoit' }, { who: 'malchik', act: 'stoit' }]
export const CAST = [...GROUP, ...LATER].map((m, i) => ({ az: 0, late: i * 1.7, ...m, at: AT, led: true }))

// лошади итога «раздать»: место, куда смотрит, рост, масть. До ответа их не видно (zhivnost.js, later)
export const HORSES = [
  [[9.4, 32.6], 300, 1.02, ['#7a4a2c', '#2a1b12']], [[4.6, 38.2], 60, 0.98, ['#4a3226', '#1e1512']], [[17.0, 33.0], 262, 1.0, ['#b98a5a', '#e2d3b4']], [[5.4, 52.4], 74, 1.03, ['#8f8a84', '#4a4644']], [[14.6, 45.4], 306, 0.97, ['#8a5434', '#231812']],
  [[1.0, 62.6], 210, 1.0, ['#6a4028', '#2a1b12']], [[-3.0, 71.4], 130, 0.99, ['#c9b28c', '#efe3c8']], [[21.6, 27.0], 340, 1.01, ['#5a3a28', '#1c1410']], [[2.6, 45.0], 30, 0.86, ['#9a5a34', '#3a2418']]
]
export const HERD = HORSES.map(([at, az, tall, dye], i) => ({ kind: i % 3 === 1 ? 'horse' : 'horseg', at, az, tall, dye, later: true }))

// Итоги. church, school: какие тела показать (village.js, show); men: кто из LATER где стоит; view: откуда видно в конце, высоты от земли
export const ANSWERS = {
  роспись: {
    words: ['Обновить роспись', 'Церковь станет самой нарядной в уезде,', 'но в кассе не останется ни копейки'], at: [-24, 98], r: 11, up: 17, ear: [-24, 90], line: 'Роспись видно с большой дороги', church: 'церковь/роспись', view: [[-34.6, 89.8, 2.3], [-24.8, 96, 5.8]],
    men: [null, null, { at: [-25.3, 92.2], az: 12 }, { at: [-24.0, 92.4], az: 4 }, { at: [-22.0, 91.6], az: 340 }, { at: [-26.6, 91.8], az: 18 }, { at: [-23.2, 91.8], az: 350 }]
  },
  побелка: {
    words: ['Побелить и открыть школу', 'Выйдет дёшево, и детей станут учить,', 'но старую роспись закроет мел'], at: [-23, 134], r: 10, up: 1, ear: [-20, 126], line: 'По вечерам в школе горит свет', church: 'церковь/побелка', school: true, view: [[-1.4, 120.6, 1.9], [-23.6, 125.4, 3.8]],
    men: [null, null, null, null, { at: [-17.9, 127.4], az: 170 }, { at: [-15.4, 126.4], az: 250 }, { at: [-16.6, 125.6], az: 20 }]
  },
  раздать: {
    words: ['Раздать по дворам', 'Хватит на лошадь тем, у кого её нет,', 'а церковь подождёт ещё'], at: [8, 50], r: 16, up: 5, ear: [10, 42], line: 'Лошадь теперь в каждом дворе, а церковь всё ждёт', horses: true, view: [[15.4, 22.6, 2.5], [3, 60, 5.6]],
    men: [null, null, { at: [8.1, 34.0], az: 130 }, { at: [16.2, 45.0], az: 80 }, { at: [6.6, 53.0], az: 250 }, null, { at: [5.8, 39.6], az: 210 }]
  }
}
const PLACES = Object.entries(ANSWERS).map(([key, { words, at, r, up }]) => ({ key, words, at, r, up }))
const BODY = [[-0.75, 0.62], [0.62, 0.62], [0.95, 1.42], [-0.62, 1.38]]      // от чего ложится тень лошади: вперёд и вверх, метры

export class Tserkov {
  constructor (app) {
    this.app = app; this.answers = ANSWERS; this.cast = GROUP; const { folk, veil } = app; this.led = folk.led = new Led(folk); const men = this.men = this.led.men; this.group = men.slice(0, GROUP.length); this.later = men.slice(GROUP.length); this.others = folk.men.filter(m => !m.led); this.timers = []; this.state = ''
    this.herd = app.view.zoo.list.filter(b => b.later); this.row = veil.n; veil.n += this.herd.length; this.porch = new Piece(app.goods, 'kryltso', veil); this.reset()
  }

  // ---------------------------------------------------------------- время рассказа. Начали заново: всё, что ждало, забыто
  wait (left) { return new Promise(done => this.timers.push({ left, done })) }
  up ([p, t]) { const h = ([x, y, z]) => [x, y, Math.max(this.app.land.height(x, -y), this.app.land.water) + z]; return [h(p), h(t)] }      // высоты у видов от земли
  fly (view, long) { if (!this.own) this.app.rig.fly(...this.up(view), { calm: this.app.calm, long }) }
  touched () { this.own = true; this.app.nebo.hurry() }

  put (m, o, q) { if (!q) { m.gone = true; return } this.led.put(m, { at: q.at, az: q.az, walk: 'idti', stand: q.stand || o.act, lift: q.lift }) }
  /** улица: кто ходит, на странице не виден */
  street (on) { for (const m of this.others) m.gone = !on && !!m.way; if (this.app.teams) this.app.teams.hush = !on }
  /** какая стоит церковь, есть ли школа и горит ли вечером свет. Стену школы камера обходит, только когда та построена */
  look (a) { const { view, rig } = this.app; view.show(a?.church || 'церковь/ветхая'); view.show(a?.school ? 'школа/изба' : 'школа/'); if (a?.school) this.porch.stand(-25, 134, 11.459, { up: 0.9 }); else this.porch.hide(); this.app.nebo.dusk = { ...years(this.app.year).dusk, ...(a?.school ? { lamp: 0.9 } : {}) }; const box = a?.school && Object.values(view.later || {})[0]; rig?.extra(box ? [[box[1], box[2], box[3], box[4], box[5], box[6], box[7]]] : []) }
  horses (on) {
    const { veil, land } = this.app; this.herd.forEach((b, i) => {
      b.away = !on; const c = Math.cos(b.yaw); const s = Math.sin(b.yaw); BODY.forEach(([f, h], k) => { const q = veil.spots[(this.row + i) * 4 + k]; if (!on) { q.w = 0; return } const x = b.x + c * f * b.grow; const z = b.z - s * f * b.grow; veil.fall(V(x, land.height(x, z) + h * b.grow, z), q, 1) })
    })
  }

  reset () {
    this.app.page?.tidy(); this.timers = []; this.state = 'сход'; this.own = false; this.answer = null; this.look(null); this.horses(false); this.street(true)
    this.group.forEach((m, i) => this.put(m, GROUP[i], { at: [AT[0] + GROUP[i].at[0], AT[1] + GROUP[i].at[1]], az: GROUP[i].az })); for (const m of this.later) m.gone = true
  }

  /** shown: подводку уже показал фильм года (filmy.js) */
  async begin (again = false, shown = false) {
    const { choice, stage, nebo, page } = this.app; choice.close(true); choice.say(''); stage('ask'); page.prepare().catch(e => console.error(e))
    if (this.answer) { again = true; this.own = false; this.state = 'назад'; await nebo.go({ to: this.up(OVER), swap: [() => this.reset()], evening: 0, pace: 1.35 }).seen; choice.wait(AT, 7) } else {
      nebo.evening = 0; this.reset(); choice.wait(AT, 7)
      if (!again && !shown) { choice.say('Церковь сорок лет никто не чинил'); this.fly(NEAR); await this.wait(this.app.calm ? 3.5 : 6.4); choice.say('Собрали общие деньги. На всё не хватит'); await this.wait(this.app.calm ? 3 : 4.4) }
    }
    choice.cloud(1); if (!nebo.on) this.fly(OVER); await this.wait(again ? 1.6 : 4.6)
    const { key, own } = await choice.ask({ line: 'Церковь обветшала, а барин больше не платит. На что пустить общие деньги?', places: PLACES, from: this.up(OVER), glow: true, byDefault: 'побелка', minute: 60, aim: k => this.turnTo(k) }); await this.go(key, own)
  }

  // к чему зритель присматривается, туда поворачивается и сход
  turnTo (key) { this.group.forEach((m, i) => { const at = [m.pos.x, -m.pos.z]; this.led.look(m, key ? azimuth(at, ANSWERS[key].at) + (i % 3 - 1) * 7 : GROUP[i].az, 0.08 + (i * 3 % 7) * 0.10) }) }

  async go (key, own) {
    const { choice, stage, nebo } = this.app; const a = this.answer = ANSWERS[key]; this.own = false; this.state = 'ответ'; choice.wait(null); choice.say(''); await this.wait(0.45); choice.close(); this.state = 'небо'
    if (await this.app.page.tell(this, key, { jobs: this.settle(key), view: this.up(a.view), ear: a.ear })) { this.state = 'готово'; await this.wait(2.5); stage('after', 'А если иначе?'); return }
    const way = nebo.go({ to: this.up(a.view), ear: a.ear, evening: 1, swap: this.settle(key) }); await way.seen; this.state = 'готово'; choice.say(a.line); await way.done; await this.wait(7); stage('after', 'А если иначе?')
  }

  /** готовый итог, по одному делу за кадр */
  settle (key) { const a = ANSWERS[key]; return [() => this.look(a), () => { this.street(false); this.horses(!!a.horses); for (const m of this.group) m.gone = true; this.crowd(a) }] }
  /** те, кого видно в конце */
  crowd (a = this.answer) { this.later.forEach((m, i) => this.put(m, LATER[i], a?.men?.[i])) }

  /** зритель передумал смотреть: день возвращается, люди остаются, где были */
  end () { this.app.nebo.stop(); this.timers = []; this.app.choice.close(); this.state = 'вышли'; if (!this.answer) this.app.nebo.evening = 0; this.app.stage('free') }

  step (dt) { for (const q of this.timers.slice()) { q.left -= dt; if (q.left <= 0) { this.timers.splice(this.timers.indexOf(q), 1); q.done() } } this.led.step(dt); this.porch.far(this.app.camera.position) }
}

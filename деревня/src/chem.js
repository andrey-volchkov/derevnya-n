// «Чем жить», апрель 1873 года: дорогу на Курск забрала чугунка, барской работы больше нет, землю поделили на полоски. Чем деревня будет жить дальше. Задание: ТЗ, раздел про 1873 год, и РЕШЕНИЯ.md.
// Устроено как tserkov.js: сход на меже, вопрос, камера уходит в небо, живая страница (listy.js), камера отходит к готовому итогу. Метры карты: x на восток, y на север.
// Кирпич предлагаем, только если в 1800 году колодец рыли в овраге: тогда и нашли глину.
import { clamp } from './core.js'
import { Dym, LONG, PACE } from './dym.js'
import { Led, azimuth } from './led.js'
import { recall, standing } from './pamyat.js'

const AT = [88.2, 53.2]; export const NEAR = [[96.6, 58.6, 1.5], [60, 34, 4.4]]; const OVER = [[14, -152, 56], [17, -4, 2]]; const WIDE = [[3, -188, 72], [4, -4, 2]]      // WIDE: когда предлагаем и кирпич, печи стоят далеко на западе
// бросили пахать и сошлись на меже: шапки, бороды, один опёрся на лопату. at: где стоит от середины
const GROUP = [
  { who: 'starik', act: 'pokazyvaet', at: [-1.7, 1.5], az: 190, mirror: false, dye: { top: '#e6dcc6' } }, { who: 'muzhik', act: 'govorit', at: [0.4, 1.9], az: 220, dye: { top: '#efe5d2', low: '#5f6680' } },
  { who: 'muzhik', act: 'stoit_lopata', at: [2.0, 0.2], az: 285, dye: { top: '#d5cbb8' } }, { who: 'muzhik', act: 'stoit', at: [1.2, -1.9], az: 330, dye: { top: '#c3b196', low: '#4c4640' } },
  { who: 'paren', act: 'stoit', at: [-0.7, -2.3], az: 10, dye: { top: '#d9b28c' } }, { who: 'muzhik', act: 'bez_shapki', at: [-2.7, -0.6], az: 75, dye: { top: '#e9e2d4' } }, { who: 'malchik', act: 'stoit', at: [3.3, 2.0], az: 240 }
]
// есть только на страницах и в итогах
const LATER = [{ who: 'starik', act: 'stoit' }, { who: 'baba', act: 'stoit', dye: { hat: '#c98a34', top: '#efe2d8' } }, { who: 'devochka', act: 'stoit' }, { who: 'malchik', act: 'stoit' }, { who: 'muzhik', act: 'kopat', dye: { top: '#d9cdb6' } }, { who: 'paren', act: 'stoit_lopata', dye: { top: '#d8c39a' } }, { who: 'muzhik', act: 'stoit', dye: { top: '#c9b8a0' } }]
export const CAST = [...GROUP, ...LATER].map((m, i) => ({ az: 0, late: i * 1.7, ...m, at: AT, led: true }))

// Итоги. men: кто из LATER где стоит; view: откуда видно в конце, высоты от земли
export const ANSWERS = {
  'пашня': {
    words: ['Пахать, как раньше', 'Свой хлеб, и ни от кого не зависишь,', 'но земли на всех уже не хватает'], at: [92, -6], r: 17, up: 1, ear: [90, 44], line: 'Поле опять поделили, вышло ещё уже', view: [[119, 91, 6], [56, 30, 2.5]], men: [null, null, { at: [106.4, 80.6], az: 230 }, { at: [105.4, 81.8], az: 200 }]
  },
  'сады': {
    words: ['Посадить сады', 'Яблоки можно продавать в Курске,', 'но первых ждать лет семь'], at: [31, 60], r: 16, up: 1, ear: [-38, 156], line: 'По всей деревне торчат прутики', view: [[-47, 171, 4.4], [-25, 112, 2]], men: [{ at: [-37.6, 151.0], az: 300 }, { at: [-35.4, 153.2], az: 350 }, { at: [-34.4, 152.6], az: 330 }]
  },
  'кирпич': {
    words: ['Жечь кирпич', 'Деньги появятся в первое же лето,', 'но печам нужны глина и роща'], at: [-76, -33], r: 16, up: 1, ear: [-66, -32], line: 'Печи дымят с мая по октябрь', view: [[-30, -37, 7], [-70, -28, 1]], men: [null, null, null, null, null, { at: [-67.6, -30.4], az: 280 }, { at: [-66.2, -33.6], az: 300 }]
  }
}
const clay = () => recall(1800, 'posredi') === 'ovrag'; const over = () => clay() ? WIDE : OVER
const places = () => Object.entries(ANSWERS).filter(([key]) => key !== 'кирпич' || clay()).map(([key, { words, at, r, up }]) => ({ key, words, at, r, up }))

export class Chem {
  constructor (app) {
    this.app = app; this.answers = ANSWERS; this.cast = GROUP; const { folk } = app; this.led = folk.led = new Led(folk); const men = this.men = this.led.men; this.group = men.slice(0, GROUP.length); this.later = men.slice(GROUP.length); this.others = folk.men.filter(m => !m.led); this.timers = []; this.state = ''; this.dym = new Dym(app.scene); this.train(-PACE * 40); this.reset()
  }

  // ---------------------------------------------------------------- время рассказа. Начали заново: всё, что ждало, забыто
  wait (left) { return new Promise(done => this.timers.push({ left, done })) }
  up ([p, t]) { const h = ([x, y, z]) => [x, y, Math.max(this.app.land.height(x, -y), this.app.land.water) + z]; return [h(p), h(t)] }      // высоты у видов от земли
  fly (view, long) { if (!this.own) this.app.rig.fly(...this.up(view), { calm: this.app.calm, long }) }
  touched () { this.own = true; this.app.nebo.hurry() }

  put (m, o, q) { if (!q) { m.gone = true; return } this.led.put(m, { at: q.at, az: q.az, walk: 'idti', stand: q.stand || o.act, lift: q.lift }) }
  /** улица: кто ходит, на странице не виден */
  street (on) { for (const m of this.others) m.gone = !on && !!m.way; if (this.app.teams) this.app.teams.hush = !on; }

  reset () {
    // школа, если её открыли в 1861-м, для камеры такая же стена, как и любая изба
    const { rig, view } = this.app; const box = standing(1873).includes('школа/изба') && Object.values(view.later || {})[0]; rig?.extra(box ? [box.slice(1)] : [])
    this.app.page?.tidy(); this.timers = []; this.state = 'сход'; this.own = false; this.answer = null; this.street(true)
    this.group.forEach((m, i) => this.put(m, GROUP[i], { at: [AT[0] + GROUP[i].at[0], AT[1] + GROUP[i].at[1]], az: GROUP[i].az })); for (const m of this.later) m.gone = true
  }

  /** shown: подводку уже показал фильм года (filmy.js) */
  async begin (again = false, shown = false) {
    const { choice, stage, nebo, page } = this.app; choice.close(true); choice.say(''); stage('ask'); page.prepare().catch(e => console.error(e))
    if (this.answer) { again = true; this.own = false; this.state = 'назад'; await nebo.go({ to: this.up(over()), swap: [() => this.reset()], evening: 0, pace: 1.35 }).seen; choice.wait(AT, 7) } else {
      nebo.evening = 0; this.reset(); choice.wait(AT, 7)
      if (!again && !shown) { choice.say('Извоз забрала чугунка, а земли на всех не хватает'); this.fly(NEAR); await this.wait(this.app.calm ? 3.5 : 6.4); choice.say('Сошлись на меже решать, чем жить дальше'); await this.wait(this.app.calm ? 3 : 4.4) }
    }
    choice.cloud(1); if (!nebo.on) this.fly(over()); await this.wait(again ? 1.6 : 4.6)
    const { key, own } = await choice.ask({ line: 'Дорога кормить перестала. Чем деревне жить дальше?', places: places(), from: this.up(over()), glow: true, byDefault: 'пашня', minute: 60, aim: k => this.turnTo(k) }); await this.go(key, own)
  }

  // к чему зритель присматривается, туда поворачивается и сход
  turnTo (key) { this.group.forEach((m, i) => { const at = [m.pos.x, -m.pos.z]; this.led.look(m, key ? azimuth(at, ANSWERS[key].at) + (i % 3 - 1) * 7 : GROUP[i].az, 0.08 + (i * 3 % 7) * 0.10) }) }

  async go (key, own) {
    const { choice, stage, nebo } = this.app; const a = this.answer = ANSWERS[key]; this.own = false; this.state = 'ответ'; choice.wait(null); choice.say(''); await this.wait(0.45); choice.close(); this.state = 'небо'
    if (await this.app.page.tell(this, key, { jobs: this.settle(key), view: this.up(a.view), ear: a.ear })) { this.state = 'готово'; await this.wait(2.5); stage('after', 'А если иначе?'); return }
    const way = nebo.go({ to: this.up(a.view), ear: a.ear, evening: 1, swap: this.settle(key) }); await way.seen; this.state = 'готово'; choice.say(a.line); await way.done; await this.wait(7); stage('after', 'А если иначе?')
  }

  /** готовый итог, по одному делу за кадр */
  settle (key) { const a = ANSWERS[key]; return [() => { this.street(false); for (const m of this.group) m.gone = true; this.crowd(a) }] }
  /** те, кого видно в конце */
  crowd (a = this.answer) { this.later.forEach((m, i) => this.put(m, LATER[i], a?.men?.[i])) }

  /** зритель передумал смотреть: день возвращается, люди остаются, где были */
  end () { this.app.nebo.stop(); this.timers = []; this.app.choice.close(); this.state = 'вышли'; if (!this.answer) this.app.nebo.evening = 0; this.app.stage('free') }

  step (dt) { for (const q of this.timers.slice()) { q.left -= dt; if (q.left <= 0) { this.timers.splice(this.timers.indexOf(q), 1); q.done() } } this.led.step(dt); this.train(this.way + dt * PACE) }
  /** чугунка: раз в две с лишним минуты за полями проходит поезд, видно один дым. way: сколько метров прошёл, меньше нуля: ещё не показался */
  train (way, k = clamp(way / 60)) { if (way >= 0 && this.way < 0 && !this.app.leap?.on) this.app.zvuk?.once('gudok-dalniy'); this.way = way > LONG + 600 ? -PACE * 60 : way; this.dym.set(this.way, k) }
}

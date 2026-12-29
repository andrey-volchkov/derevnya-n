// «Теснота», октябрь 1886 года: народу стало втрое, земли на всех не хватает. Полоски тянут из шапки по жребию, трём семьям пусто, и они стоят у пруда с возами, пока деревня решает, куда их селить.
// После ответа никто не ходит и не строит: камера сразу уходит к одному красивому месту и стоит, а перед ней проходят осень, зима и весна, и деревня меняется сама (listy86.js, pora.js). Так решил Андрей 28 декабря 2026.
// Метры карты: x на восток, y на север.
import { V } from './core.js'
import { Led } from './led.js'
import { Piece } from './podvizh.js'
import { Pora, fetch86 } from './pora.js'
import { SPRING86 } from './listy86.js'
import { zakat } from './years.js'

export const AT = [23, -26]; export const NEAR = [[38.9, -19.4, 1.9], [26.6, -24.8, 1.35]]; const OVER = [[14, -196, 80], [19, 30, 0]]
// у колоды с шапкой: старик трясёт жребий, один уже без шапки (она на колоде), остальные ждут. at: где стоит от шапки
const GROUP = [
  { who: 'starik', act: 'pokazyvaet', at: [-0.95, 0.75], az: 128, dye: { top: '#8c7f6c' } }, { who: 'muzhik', act: 'bez_shapki', at: [0.35, 1.25], az: 190, dye: { top: '#6f5a48' } },
  { who: 'muzhik', act: 'stoit', at: [-1.75, -0.65], az: 70, dye: { top: '#7d6a55' } }, { who: 'muzhik', act: 'govorit', at: [1.55, 1.85], az: 215, dye: { top: '#5d5348' } }, { who: 'paren', act: 'stoit', at: [-0.75, 2.45], az: 165 },
  { who: 'baba', act: 'stoit', at: [-2.7, 1.35], az: 110, dye: { hat: '#a79a80' } }, { who: 'starik', act: 'stoit', at: [-3.3, -0.5], az: 80 }, { who: 'baba', act: 'govorit', at: [-2.2, 3.1], az: 140, dye: { hat: '#8a6a58' } }, { who: 'muzhik', act: 'greetsya', at: [2.75, 0.8], az: 250, dye: { top: '#84705a' } },
  // три семьи у возов
  { who: 'muzhik', act: 'zhdet', at: [6.2, 5.2], az: 236, dye: { top: '#74604d' } }, { who: 'baba', act: 'zhdet', at: [7.4, 4.5], az: 246, dye: { hat: '#93876f' } }, { who: 'devochka', act: 'stoit', at: [6.9, 3.6], az: 262 },
  { who: 'baba', act: 'stoit', at: [-6.6, -4.6], az: 48, dye: { hat: '#7b6652' } }, { who: 'malchik', act: 'stoit', at: [-5.8, -5.5], az: 40 }, { who: 'muzhik', act: 'stoit', at: [-7.4, -3.6], az: 62, dye: { top: '#66574a' } },
  { who: 'muzhik', act: 'greetsya', at: [1.4, 9.0], az: 186, dye: { top: '#7f6c58' } }, { who: 'baba', act: 'zhdet', at: [2.6, 8.5], az: 192, dye: { hat: '#9c8f78' } }
]
// эти ждать не стали: воз у крайней избы, с утра едут в Сибирь. Стоят весь октябрь, фильм года снимает их против солнца. at: метры карты
const SIBIR = [{ who: 'muzhik', act: 'stoit', at: [29.8, 109.6], az: 58, dye: { top: '#6d5b4a' } }, { who: 'baba', act: 'zhdet', at: [33.9, 113.6], az: 240, dye: { hat: '#8b7a62' } }, { who: 'malchik', act: 'stoit', at: [30.6, 109.0], az: 44 }]
const VOZ = ['voz_skarb', 32.0, 111.6, 138]
export const CAST = [...GROUP, ...SIBIR].map((m, i) => ({ ...m, late: i * 1.7, at: AT, led: true }))
// вещь, место от шапки, куда повёрнута, какой шире тенью
const CARTS = [['voz_skarb', 9.8, 4.4, 24], ['voz_brevna', -9.6, -5.4, 208], ['voz_kadki', 2.4, 12.2, 96]]
const SHADE = [[-1.35, -0.45, 0.1], [1.35, -0.45, 0.1], [1.25, 0.45, 1.6], [-1.25, 0.45, 1.6]]

// view: откуда видно в конце, высоты от земли
export const ANSWERS = {
  'роща': { words: ['Вырубить рощу', 'Земля выйдет добрая, на всех,', 'но в беду укрыться будет негде'], at: [-88, 54], r: 26, up: 6, view: [[-97.4, 32.8, 2.1], [-78, 75, 2.4]] },
  'склон': { words: ['Занять склон оврага', 'Близко и к воде, и к своим,', 'но земля там ползёт'], at: [-41, -4], r: 19, up: 1, view: [[-57.4, 17.8, 2.1], [-43.4, 36, 2.6]] },
  'дорога': { words: ['Отселить за дорогу', 'Места много, хоть целая улица,', 'но кто бы ни ехал, первыми встретят их'], at: [152, 60], r: 27, up: 2, view: [[126.7, 93.1, 2.2], [158.4, 62.6, 2.4]] }
}
const places = () => Object.entries(ANSWERS).map(([key, { words, at, r, up }]) => ({ key, words, at, r, up }))
const GROVE = ([x, y]) => x < -56 && x > -120 && y > 36 && y < 72

export class Tesno {
  constructor (app) {
    this.app = app; this.answers = ANSWERS; this.pora = {}; const { folk } = app; this.led = folk.led = new Led(folk); this.group = this.led.men; this.others = folk.men.filter(m => !m.led); this.timers = []; this.frames = []; this.state = ''
    this.hat = new Piece(app.goods, 'shapka_zhrebiy', app.veil, [[-0.3, 0, 0], [0.3, 0, 0], [0.3, 0, 0.6], [-0.3, 0, 0.6]]); this.carts = CARTS.map(([name]) => new Piece(app.goods, name, app.veil, SHADE)); this.voz = new Piece(app.goods, VOZ[0], app.veil, SHADE); this.reset()
  }

  // ---------------------------------------------------------------- время рассказа
  wait (left) { return new Promise(done => this.timers.push({ left, done })) }
  pause = () => new Promise(done => this.frames.push(done))
  up ([p, t]) { const h = ([x, y, z]) => [x, y, Math.max(this.app.land.height(x, -y), this.app.land.water) + z]; return [h(p), h(t)] }
  fly (view, how) { this.app.rig.fly(...this.up(view), { calm: this.app.calm, ...how }) }

  /** времена года для этого ответа: привезти и собрать, по одному делу за кадр */
  async season (key, pause = this.pause) { const p = this.pora[key] ??= new Pora(this.app, key); if (!p.loaded) await (p.coming ??= p.ready(pause)); return p }
  /** что летит с неба сейчас; спрашивает perehod.js. В узком объективе фильма лист у самого глаза занял бы полкадра */
  get fall () { return this.now?.fall ?? (this.app.kino?.on && this.app.angle < 25 ? 0 : undefined) }

  /** те, кто тянет жребий, и возы */
  crowd (on) {
    this.group.forEach((m, i) => { const q = GROUP[i] || SIBIR[i - GROUP.length]; const at = GROUP[i] ? [AT[0] + q.at[0], AT[1] + q.at[1]] : q.at; if (on) this.led.put(m, { at, az: q.az, walk: 'idti', stand: q.act }); else m.gone = true })
    if (on) { this.hat.stand(...AT, 35); this.carts.forEach((q, i) => { const [, x, y, deg] = CARTS[i]; q.stand(AT[0] + x, AT[1] + y, deg) }); this.voz.stand(...VOZ.slice(1)) } else for (const q of [this.hat, this.voz, ...this.carts]) q.hide()
  }
  /** улица: пока перед нами проходит год, на ней никого, и дорога пуста */
  street (on) { for (const m of this.others) m.gone = !on && !!m.way; if (this.app.teams) this.app.teams.hush = !on }

  reset () {
    const { rig, view, page, nebo } = this.app; page?.tidy(); this.ogni?.gone(); this.ogni = null; if (this.now) { this.now.back(); this.now = null } view.empty = false; this.fell(false); rig?.extra([]); if (nebo) nebo.mood = null
    this.timers = []; this.state = 'жребий'; this.answer = null; this.street(true); this.crowd(true)
  }
  /** рощи больше нет: ни шума листвы, ни ворон, и камера её не обходит */
  fell (yes) { this.bare = yes; this.heard = null; this.app.rig?.without(yes ? o => o.t && GROVE([o.x, -o.z]) : null) }
  hush () { const list = this.app.zvuk?.list; if (!list || list === this.heard) return; this.heard = list; for (const s of list) if (s.id === 'listva' || s.id === 'vorony') { s.full ??= s.at; s.at = this.bare ? s.full.filter(q => !GROVE(q)) : s.full } }

  /** shown: подводку уже показал фильм года (filmy.js) */
  async begin (again = false, shown = false) {
    const { choice, stage, nebo, page } = this.app; choice.close(true); choice.say(''); stage('ask'); page.prepare().catch(e => console.error(e)); this.fetch()
    if (this.answer) { again = true; this.state = 'назад'; await nebo.go({ to: this.up(OVER), swap: [() => this.reset()], evening: 0, pace: 1.35 }).seen; nebo.mood = null; choice.wait(AT, 7) } else {
      nebo.evening = 0; this.reset(); choice.wait(AT, 7)
      if (!again && !shown) { choice.say('Землю делят по жребию: полоски тянут из шапки'); this.fly(NEAR); await this.wait(this.app.calm ? 3.5 : 6.4); choice.say('Трём семьям достались пустые'); await this.wait(this.app.calm ? 3 : 4.4) }
    }
    choice.cloud(1); if (!nebo.on) this.fly(OVER, { long: 4.8, hold: 0.15 }); /* коротко */ await this.wait(again ? 1.6 : 4.6)
    const { key } = await choice.ask({ line: 'Трём семьям земли не хватило. Куда их селить?', places: places(), from: this.up(OVER), glow: true, byDefault: 'дорога', minute: 60 }); await this.go(key)
  }
  /** зима и весна едут, пока зритель думает: сначала общее, потом своё у каждого ответа */
  async fetch () { for (const key of Object.keys(ANSWERS)) await fetch86(key).catch(() => {}) }

  async go (key) {
    const { choice, stage, nebo, page, rig, zvuk } = this.app; const a = this.answer = ANSWERS[key]; this.state = 'ответ'; choice.wait(null); choice.say(''); this.street(false); const season = this.season(key); await this.wait(0.45); this.crowd(false); choice.close(); this.state = 'страница'
    const p = page.open(1886, key, this); page.near = true; rig.lock = true; document.body.classList.add('up'); zvuk?.scene(p.sound, { solo: true })
    // камера уходит прямо над крышами, без неба, к одной близкой вещи: год пройдёт на ней (listy86.js)
    const [to, look] = p.way.to.map(([x, y, z]) => V(x, z, -y)); this.lens = { from: this.app.angle, to: p.way.lens, k: 0 }; rig.ride(to, look, this.app.calm); if (rig.glide) { rig.glide.len *= 1.32; this.lens.long = rig.glide.len }; this.dusk(p.way.mood)
    for (const f of p.swap) { const more = f(); while (more?.next && !more.next().done) await this.pause(); await this.pause() } this.now = await season; this.now.sky(page.o.sky); this.now.mist = page.o.gale; page.o.ready?.(this.now)
    while (rig.glide && !page.cut) await this.pause(); rig.glide = null; this.lens = null; rig.lock = false; page.near = false; document.body.classList.remove('up'); nebo.sky(1); nebo.light(1); nebo.evening = 1
    await page.play(this.up(a.view).map(([x, y, z]) => V(x, z, -y))); this.spring(); this.state = 'готово'; await this.wait(2.5); stage('after', 'А если иначе?')
  }
  /** день вечереет, пока камера едет: свет страницы приходит вместе с ней */
  dusk (mood) { const { nebo } = this.app; nebo.mood = mood; mood.sky.forEach((c, i) => this.app.U.uSkyE.value[i].set(...c)); nebo.evening = 1 }
  /** год прошёл, зритель гуляет по весне: свет её остаётся, люди и скотина вернулись */
  spring () { const { nebo, view } = this.app; nebo.mood = SPRING86(nebo.plain(zakat(1886))); nebo.wear(nebo.mood); view.empty = false; this.street(true) }

  /** зритель передумал смотреть */
  end () { this.app.nebo.stop(); this.timers = []; this.app.choice.close(); this.state = 'вышли'; if (!this.answer) this.app.nebo.evening = 0; this.app.stage('free') }

  step (dt) {
    for (const f of this.frames.splice(0)) f(); for (const q of this.timers.slice()) { q.left -= dt; if (q.left <= 0) { this.timers.splice(this.timers.indexOf(q), 1); q.done() } } this.led.step(dt); this.hush()
    const l = this.lens; if (l) { l.k = Math.min(1, l.k + dt / (l.long || 6.5)); this.app.lens(l.from + (l.to - l.from) * l.k * l.k * (3 - 2 * l.k)) }
  }
}

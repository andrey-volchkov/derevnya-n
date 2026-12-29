// «Последний сноп», вечер августа 1898 года. Задание: РЕШЕНИЯ-1898-1905.md, раздел 1. Здесь только сам выбор: дожали, решили, кому нести, и вот сноп уже там. Бег лет и картины 1905 года сюда ещё не вошли.
// Как несут, не показываем: ходьбу Андрей попросил убрать 24 декабря 2026. Камера уходит в небо (nebo.js), песню слышно всё ближе, а внизу солнце уже село, в избах загораются огни (chas.js) и сноп стоит там, куда его решили отнести. Устроено так же, как kolodec.js
// Метры карты: x на восток, y на север
import { U, V, clamp, smooth } from './core.js'
import { GRIPS, Led, azimuth } from './led.js'
import { LONG, Sheaves } from './sheaf.js'
import { smoke } from './strokes.js'
import { Deti } from './deti.js'
import { Prazdnik, VIEW } from './prazdnik.js'

const AT = [-52, 30]                                 // последний сноп на краю поля
const FIELD = { x: [-66, -38], y: [18, 49] }         // полоса ржи, которую дожинают
const NEAR = [[-37, 3, 1.2], [-52.8, 31, 7]]; const OVER = [[-57, -150, 71], [-48.6, 0, 11.5]]
// гурьба у снопа. Первый держит. at: где стоит от снопа
const GROUP = [
  { who: 'muzhik', at: [0.62, 0.2], dye: { top: '#ffffff', low: '#7184b4', hat: '#7d756e', hair: '#5f4534' } },
  { who: 'baba', at: [-1.5, 1.7], dye: { top: '#ffffff', low: '#b8504e', hat: '#eeb650' } }, { who: 'malchik', at: [1.6, -0.9] },
  { who: 'muzhik', at: [2.3, 1.5], dye: { top: '#bccbe6', low: '#a29c92', hat: '#c0b49c' } }, { who: 'starik', at: [0.2, 2.6] },
  { who: 'baba', at: [1.4, 2.9], dye: { top: '#e8c9bc', low: '#6278b0', hat: '#fbf6ea' } }, { who: 'paren', at: [-2.8, 0.7], dye: { top: '#e8503c' } },
  { who: 'devochka', at: [-2.1, 2.8] }, { who: 'baba', at: [3.3, 0.1], dye: { top: '#f4e8d0', low: '#7c8a5c', hat: '#ee5c40' } }, { who: 'paren', at: [2.9, 2.9], dye: { top: '#7296da' } }
]
// те, кто выходит навстречу: хозяин усадьбы и двое Сычовых. Барина своей фигурой «Персонажи» ещё не делали, это перекрашенный старик
const HOSTS = [{ who: 'starik', dye: { top: '#f3e3bd', low: '#6d6a72', hair: '#dcd6cc' } }, { who: 'baba', dye: { top: '#ffffff', low: '#8c5a80', hat: '#eeb650' } }, { who: 'starik', dye: { top: '#efe2c6' } }]
export const CAST = [...GROUP, ...HOSTS].map((m, i) => ({ who: m.who, dye: m.dye, act: 'stoit', at: AT, az: 0, led: true, late: i * 1.7 }))

// Три ответа. words: слово и две строки, что получат и чем заплатят; line: строка в конце; view: откуда смотрим на итог; rest: где останется сноп; homes: кто где стоит, по порядку GROUP, остальных здесь нет; face: куда смотрят; hosts: кто встречает
const PORCH = [-58.6, 186.9]; const FRONT = [0.34, -0.94]; const out = (d, s = 0) => [PORCH[0] + FRONT[0] * d - FRONT[1] * s, PORCH[1] + FRONT[1] * d + FRONT[0] * s]
export const ANSWERS = {
  barin: {
    words: ['Барину', 'Он вынесет водки,', 'но сеяли вы, а не он'], line: 'Барин вышел на крыльцо. Так делали всегда', at: [-60, 189], r: 27, up: 8, song: true, grip: 'high', view: [[-43.4, 167.4, 21.2], [-58.9, 186.2, 20.4]],
    rest: { at: out(2.7, -0.3), up: [0.05, 1, 0.02] }, homes: [out(3.5, -1.0), out(6.0, -3.0), out(4.1, 3.0), out(4.9, 3.5), out(7.8, 0.6), out(6.3, 0.2), out(7.9, -2.4), out(6.7, -1.4), out(6.0, 4.3), out(4.8, -1.7)], face: PORCH,
    hosts: [{ i: 0, at: out(0.15, 0.62), lift: 1.12 }]
  },
  sebe: {
    words: ['Себе', 'Сами сеяли, сами и съедим,', 'но барин это запомнит'], line: 'Сноп дома. На холм в этот год никто не пошёл', at: [1, 30], r: 12, up: 4, song: true, grip: 'high', view: [[18.6, 11.4, 5.6], [2.4, 31.5, 4.2]],
    rest: { at: [3.7, 29.6], up: [-0.06, 1, 0.03], lift: 0.42 }, homes: [[4.9, 30.0], [6.7, 30.3], [7.4, 32.3], [6.0, 28.4], [7.6, 27.6], [8.3, 33.8], [5.6, 31.7], [6.2, 33.3], [8.9, 31.2], [8.4, 29.4]], face: [3.2, 30.4],
    hosts: [{ i: 1, at: [3.75, 30.9], lift: 0.42 }, { i: 2, at: [5.2, 26.9] }]
  },
  hata: {
    words: ['В хату у оврага', 'Хлеб тем, у кого пусто,', 'но водки никто не вынесет'], line: 'С осени сюда пустят всех, кому негде жить', at: [-79, -44], r: 10, up: 3.5, song: false, grip: 'back', view: [[-67.6, -29.6, 3.6], [-80.4, -41.4, 1.6]],
    rest: { at: [-80.9, -41.2], up: [0, 1, 0.3] }, homes: [[-81.9, -40.2], [-81.0, -38.7], [-80.0, -37.9]], face: [-80.9, -41.4], hosts: []
  }
}
const PLACES = Object.entries(ANSWERS).map(([key, { words, at, r, up }]) => ({ key, words, at, r, up }))
// простые снопы на жнивье: две бабки, прислонены друг к другу
const SHOCKS = [[-57.2, 33.6], [-46.2, 26.2]].flatMap(([x, y]) => [[0, 0.32], [0.29, -0.17], [-0.29, -0.17]].map(([u, v]) => ({ at: [x + u, y + v], up: [-u * 0.62, 1, v * 0.62] })))

export class Snop {
  constructor (app) {
    this.app = app; this.answers = ANSWERS; const { folk } = app; this.led = folk.led = new Led(folk); [this.group, this.hosts] = [this.led.men.slice(0, GROUP.length), this.led.men.slice(GROUP.length)]; this.first = this.group[0]; this.mowers = folk.men.filter(m => m.act === m.head.acts.kosit)
    this.sheaves = new Sheaves(app.land); app.scene.add(...this.sheaves.meshes); this.hand = folk.info.bones.indexOf('prop_a'); this.timers = []; this.state = ''; this.lift = this.raise = 0; this.lying = { p: V(0, 0, 0), up: V(0, 1, 0) }; this.fest = new Prazdnik(app); this.kids = new Deti(app)
    // самовар на столе у соседей только что вскипел: второй план фильма (filmy.js)
    app.scene.add(smoke([[87.65, -22.51, app.land.height(87.65, 22.51) + 1.40]], 0.085))
  }

  // ---------------------------------------------------------------- время рассказа. Начали заново: всё, что ждало, забыто
  wait (left) { return new Promise(done => this.timers.push({ left, done })) }
  fly (view, how) { this.app.rig.fly(...view, { calm: this.app.calm, ...how }) }
  /** зритель сам взялся за камеру: дальше она без него не ездит, пока он не выберет */

  lay ({ at: [x, y], up, lift = 0 }) { this.lying.p.set(x, this.app.land.height(x, -y) + lift + 0.02, -y); this.lying.up.set(up[0], up[1], up[2]).normalize() }
  reset () {
    this.feast(false); this.timers = []; this.state = 'сноп'; this.there = false; this.lift = this.raise = 0; this.answer = null; for (const m of this.mowers) m.gone = true; for (const m of this.hosts) m.gone = true
    GROUP.forEach(({ who, at: [u, v] }, i) => { const at = [AT[0] + u, AT[1] + v]; this.led.put(this.group[i], { at, az: azimuth(at, AT) + (i * 37 % 23 - 11), walk: /muzhik|baba|starik|paren/.test(who) ? 'tolpa' : 'idti', stand: i % 4 === 3 ? 'govorit' : 'stoit' }) }); this.led.put(this.first, { at: [AT[0] + 0.62, AT[1] + 0.2], az: 205 }); this.first.grip = GRIPS.high
    this.lay({ at: AT, up: [0.02, 1, 0.02] }); SHOCKS.forEach((q, i) => this.sheaves.set(i + 1, V(q.at[0], this.app.land.height(q.at[0], -q.at[1]), -q.at[1]), V(...q.up), 0.92))
  }

  /** последний план фильма года (filmy.js): полоса уже сжата, гурьба у снопа */
  last () { this.reset(); this.mow(); this.song(1) }

  async begin (again = false, shown = false) {
    const { choice, stage, nebo, chas } = this.app; choice.close(true); choice.say(''); stage('ask'); chas.ready().catch(e => console.error(e)); this.fest.ready().catch(e => console.error(e))
    // сноп уже отнесли: возвращаемся в поле так же, через небо
    if (this.there) { again = true; this.state = 'назад'; this.fadeSong(); await nebo.go({ to: OVER, swap: [() => this.reset()], evening: 0, pace: 1.35 }).seen } else { nebo.evening = 0; if (!shown || this.state !== 'сноп') this.reset() }
    this.song(1); choice.wait(AT, 7)
    if (!again && !shown) { this.mow(); choice.say('Последний сноп'); this.fly(NEAR); await this.wait(this.app.calm ? 4 : 8.5) }
    choice.cloud(1); if (!nebo.on) this.fly(OVER, { swing: -34, hold: 0.12 }); /* широкой дугой над жнивьём */ await this.wait(again ? 1.6 : 4.2)
    this.chant()
    const { key, own } = await choice.ask({ line: 'Последний сноп. Кому его нести?', places: PLACES, from: OVER, glow: true, byDefault: 'barin', minute: 60, aim: k => this.turnTo(k), hold: (f, k) => { this.first.grip = GRIPS[ANSWERS[k].grip]; this.raise = f } }); await this.go(key, own)
  }

  // к чему зритель присматривается, туда и люди смотрят
  turnTo (key) { this.group.forEach((m, i) => { const at = [m.pos.x, -m.pos.z]; this.led.look(m, azimuth(at, key ? ANSWERS[key].at : AT), 0.08 + (i * 5 % 7) * 0.09) }) }

  // ответ дан: сноп подняли, камера уходит в небо, песня приближается к тому месту, куда его несут
  async go (key, own) {
    const { choice, stage, nebo } = this.app; const a = this.answer = ANSWERS[key]; this.state = 'ответ'; this.first.grip = GRIPS[a.grip]; this.raise = 1; choice.wait(null); choice.say(''); this.song(a.song ? 1 : 0); await this.wait(0.45); choice.close(); this.state = 'небо'
    const way = nebo.go({ to: a.view, lens: this.app.wide, ear: a.homes[0], evening: 1, swap: this.settle(key) }); await way.seen; this.state = 'готово'; choice.say(own ? a.line : 'Понесли барину. Так делали всегда'); await way.done; if (a.song) this.fadeSong(); await this.wait(6)
    // вечером праздник. Прежняя картина тает, под ней уже горит костёр; кто и как к нему пришёл, не показываем. Кнопки приходят после первой зарницы
    choice.say(''); this.feast(true); await this.wait(3); choice.say('А у пруда уже жгут костёр'); await this.wait(11); stage('after', 'А если иначе?')
  }
  /** праздник у пруда (prazdnik.js). Пока он идёт, кадр «Пруд» стоит на нём; гаснет, когда начали заново */
  feast (on) {
    const { rig, kadry } = this.app; if (on === this.fest.on) return; if (on) { this.plain = rig.own; rig.own = { ...rig.own, prud: VIEW }; kadry.key = null; kadry.go('prud'); this.song(0); this.app.chant?.('in', undefined, 'posle-1898') } else rig.own = this.plain; this.fest.light(on)
  }

  /** готовый итог: сноп на месте, люди вокруг */
  settle (key) {
    const a = ANSWERS[key]
    return [
      () => { this.there = true; this.group.forEach((m, i) => { const at = a.homes[i]; if (at) this.led.put(m, { at, az: azimuth(at, a.face), stand: i % 4 === 3 ? 'govorit' : 'stoit' }); else m.gone = true }); for (const { i, at, lift = 0 } of a.hosts) this.led.put(this.hosts[i], { at, az: azimuth(at, a.homes[0]), walk: 'idti', lift }) },
      () => { this.lay(a.rest); this.lift = this.raise = 0 }
    ]
  }
  /** деревню сменил другой год */
  gone () { this.feast(false) }
  /** зритель передумал смотреть: вечер возвращается, люди остаются, где были */
  end () { this.app.nebo.stop(); this.timers = []; this.app.choice.close(); this.raise = 0; this.state = 'вышли'; this.song(this.fest.on ? 0 : this.there ? 0.35 : 1); if (!this.there) this.app.nebo.evening = 0; this.app.stage('free') }

  // ---------------------------------------------------------------- песня идёт вместе со снопом
  // на вопросе песня зрителя вместо той, что поют в поле: двух сразу не надо. Кончилась раньше ответа: снова поют в поле
  chant () { if (this.app.chant?.('in', () => { if (this.app.choice.on && !this.sings) this.song(1) })) this.song(0) }
  /** звук включили, когда вопрос уже задан */
  heard () { if (this.app.choice.on && this.state === 'сноп') this.chant() }
  song (k) { this.sings = k; this.tune() }
  fadeSong () { this.sings = 0.35; this.tune() }
  tune () { const s = this.app.zvuk?.list.find(q => q.id === 'pesnya'); if (!s) return; if (!this.score) { this.score = s; this.loud = s.gainTo; s.at = [[...AT]]; s.spot = null; s.next = Math.min(s.next, this.app.zvuk.ctx.currentTime + 0.5); s.went = true; s.wait = [3, 7] } s.gainTo = this.app.tune?.now?.p.where ? 0 : this.loud * this.sings;      /* играет музыка зрителя: в поле молчат */ const { nebo } = this.app; const k = nebo.on && this.state === 'небо' ? smooth(0.8, 7, nebo.t) : this.there ? 1 : 0; const to = this.answer?.homes[0] || AT; for (const i of [0, 1]) s.at[0][i] = AT[i] + (to[i] - AT[i]) * k }

  // ---------------------------------------------------------------- каждый кадр
  /** последняя полоса сжата. Разом и только на смене плана: пока рожь ложилась на глазах, было видно, как она пропадает рывками */
  mow () { this.app.land.mow([[(FIELD.x[0] + FIELD.x[1]) / 2, FIELD.y[0], FIELD.y[1], FIELD.x[1] - FIELD.x[0]]], true); this.mow = () => {} }
  step (dt) {
    this.fest.step(dt); this.kids.show(this.app.nebo.ground < 0.3); if (!this.state) return; const t = U.uTime.value; const F = this.app.folk; for (const q of this.timers.slice()) if ((q.left -= dt) <= 0) { this.timers.splice(this.timers.indexOf(q), 1); q.done() }
    this.lift += clamp(this.raise - this.lift, -dt / 1.3, this.state === 'ответ' ? dt / 0.6 : 1); this.first.arms = this.lift; this.led.step(dt)
    const m = this.first; F.where(m, t); const far = this.app.camera.position.distanceTo(m.at); const size = 1.12 + 0.95 * smooth(40, 150, far)      // издали сноп чуть больше настоящего, иначе его не разглядеть
    if (m.grip === GRIPS.back) { F.point(m, this.hand, P.set(0.02, -0.16, -0.30), hold); const s = Math.sin(m.yaw); const c = Math.cos(m.yaw); tip.set(-s * 0.78, 0.62, -c * 0.78).normalize(); hold.addScaledVector(tip, -LONG * size * 0.42) } else if (m.grip) { F.point(m, this.hand, P.set(0, 0.02, 0), hold); F.point(m, this.hand, P.set(0, 0.6, 0), tip).sub(hold).normalize(); tip.y += 1.2; tip.normalize(); hold.addScaledVector(tip, -LONG * size * 0.16) }
    const k = smooth(0, 1, this.lift); if (m.grip) this.sheaves.set(0, P.copy(this.lying.p).lerp(hold, k), Q.copy(this.lying.up).lerp(tip, k).normalize(), size, true); else this.sheaves.set(0, this.lying.p, this.lying.up, size, true)
    this.tune()
  }
}
const P = V(0, 0, 0); const Q = V(0, 0, 0); const hold = V(0, 0, 0); const tip = V(0, 1, 0)

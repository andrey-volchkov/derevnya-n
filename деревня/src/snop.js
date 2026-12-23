// «Последний сноп», вечер августа 1898 года. Задание: РЕШЕНИЯ-1898-1905.md, раздел 1. Здесь только сам выбор: дожали, решили, кому нести, донесли. Бег лет и картины 1905 года сюда ещё не вошли.
// Метры карты: x на восток, y на север. Проверить тропы: node tools/lyudi.mjs 1898
import { T, U, V, clamp, smooth } from './core.js'
import { GRIPS, Led, Track, azimuth } from './led.js'
import { LONG, Sheaves } from './sheaf.js'

const AT = [-52, 30]                                 // последний сноп на краю поля
const FIELD = { x: [-66, -38], y: [18, 49] }         // полоса ржи, которую дожинают
const NEAR = [[-59, 19.8, 5.6], [-52, 31, 4.4]]; const OVER = [[-57, -150, 71], [-48.6, 0, 11.5]]
// гурьба у снопа. Первый несёт. at: где стоит от снопа, back и off: место в строю. Места в строю и homes подобраны так, чтобы люди не проходили друг сквозь друга
const GROUP = [
  { who: 'muzhik', at: [0.62, 0.2], back: 0, off: 0, dye: { top: '#ffffff', low: '#7184b4', hat: '#7d756e', hair: '#5f4534' } },
  { who: 'baba', at: [-1.5, 1.7], back: 4.4, off: 0.9, dye: { top: '#ffffff', low: '#b8504e', hat: '#eeb650' } }, { who: 'malchik', at: [1.6, -0.9], back: 4.1, off: -0.9 },
  { who: 'muzhik', at: [2.3, 1.5], back: 1.7, off: 1.0, dye: { top: '#bccbe6', low: '#a29c92', hat: '#c0b49c' } }, { who: 'starik', at: [0.2, 2.6], back: 3.0, off: -1.4 },
  { who: 'baba', at: [1.4, 2.9], back: 5.6, off: 0.1, dye: { top: '#e8c9bc', low: '#6278b0', hat: '#fbf6ea' } }, { who: 'paren', at: [-2.8, 0.7], back: 7.0, off: 1.0, dye: { top: '#e8503c' } },
  { who: 'devochka', at: [-2.1, 2.8], back: 6.6, off: -1.0 }, { who: 'baba', at: [3.3, 0.1], back: 2.9, off: 0.5, dye: { top: '#f4e8d0', low: '#7c8a5c', hat: '#ee5c40' } }, { who: 'paren', at: [2.9, 2.9], back: 1.5, off: -1.0, dye: { top: '#7296da' } }
]
// те, кто выходит навстречу: хозяин усадьбы и двое Сычовых. Барина своей фигурой «Персонажи» ещё не делали, это перекрашенный старик
const HOSTS = [{ who: 'starik', dye: { top: '#f3e3bd', low: '#6d6a72', hair: '#dcd6cc' } }, { who: 'baba', dye: { top: '#ffffff', low: '#8c5a80', hat: '#7f9ad0' } }, { who: 'starik', dye: { top: '#efe2c6' } }]
export const CAST = [...GROUP, ...HOSTS].map((m, i) => ({ who: m.who, dye: m.dye, act: 'stoit', at: AT, az: 0, led: true, late: i * 1.7 }))

// Три ответа. way: тропа от поля; leave и come: откуда смотрим, как уходят и как приходят; rest: где останется сноп; row: строй, если идут не все; homes: где встанут; hosts: кто выйдет
const PORCH = [-58.6, 186.9]; const FRONT = [0.34, -0.94]; const out = (d, s = 0) => [PORCH[0] + FRONT[0] * d - FRONT[1] * s, PORCH[1] + FRONT[1] * d + FRONT[0] * s]
export const ANSWERS = {
  barin: {
    words: ['Барину', 'Он вынесет водки'], at: [-60, 189], r: 27, up: 8, song: true, grip: 'high',
    way: [[-53, 33], [-53.6, 40], [-53.8, 49], [-54.8, 58], [-55.2, 70], [-54, 80], [-57, 92], [-62, 104], [-70.5, 116], [-71, 128], [-71, 139], [-66, 150], [-64.5, 160], [-60, 170], out(9)],
    leave: NEAR, come: [[-48, 173.6, 20.7], [-58.9, 186.2, 19.5]], near: 13, rest: { at: out(2.7, -0.3), up: [0.05, 1, 0.02] },
    homes: [out(3.5, -1.0), out(6.0, -3.0), out(4.1, 3.0), out(4.9, 3.5), out(7.8, 0.6), out(6.3, 0.2), out(7.9, -2.4), out(6.7, -1.4), out(6.0, 4.3), out(4.8, -1.7)], face: PORCH,
    hosts: [{ i: 0, from: out(-3.2, 0.3), to: out(0.15, 0.62), lift: 1.12 }]
  },
  sebe: {
    words: ['Себе', 'Сами сеяли'], at: [1, 30], r: 12, up: 4, song: true, grip: 'high',
    way: [[-53, 33], [-53.5, 42], [-54.5, 54], [-55, 68], [-52.5, 76], [-46, 78], [-36, 77.5], [-26, 77], [-14, 75], [-7, 68.5], [-3, 58], [0.5, 50], [3.6, 44], [6.6, 38], [6.6, 33]],
    leave: NEAR, come: [[14, 17.5, 7.2], [2, 31.5, 2.4]], near: 14, rest: { at: [3.7, 29.6], up: [-0.06, 1, 0.03], lift: 0.42 },
    homes: [[4.9, 30.0], [6.7, 30.3], [7.4, 32.3], [6.0, 28.4], [7.6, 27.6], [8.3, 33.8], [5.6, 31.7], [6.2, 33.3], [8.9, 31.2], [8.4, 29.4]], face: [3.2, 30.4],
    hosts: [{ i: 1, from: [3.0, 30.7], to: [3.75, 30.9], lift: 0.42 }, { i: 2, from: [5.2, 25.4], to: [5.2, 26.9], lift: 0 }]
  },
  hata: {
    words: ['В хату у оврага', 'Там пусто'], at: [-79, -44], r: 10, up: 3.5, song: false, grip: 'back', row: [[0, 0], [1.5, 0.5], [3.4, -0.5]],
    way: [[-51, 28], [-49.6, 20], [-49.8, 8], [-50.3, -2.5], [-50.2, -7.5], [-52.2, -11.5], [-59, -18], [-70, -24.5], [-76.2, -30.5], [-78.6, -36.2], [-79.6, -38.6]],
    leave: [[-47.6, 8.5, 4.6], [-51.6, 28, 3.4]], come: [[-70.5, -33.2, 3.4], [-80.4, -41.4, 0.9]], near: 12, rest: { at: [-80.9, -41.2], up: [0, 1, 0.3] },
    homes: [[-81.9, -40.2], [-81.0, -38.7], [-80.0, -37.9]], face: [-80.9, -41.4], hosts: []
  }
}
const PLACES = Object.entries(ANSWERS).map(([key, { words, at, r, up }]) => ({ key, words, at, r, up }))
// простые снопы на жнивье: две бабки, прислонены друг к другу
const SHOCKS = [[-57.2, 33.6], [-46.2, 26.2]].flatMap(([x, y]) => [[0, 0.32], [0.29, -0.17], [-0.29, -0.17]].map(([u, v]) => ({ at: [x + u, y + v], up: [-u * 0.62, 1, v * 0.62] })))

export class Snop {
  constructor (app) {
    this.app = app; this.answers = ANSWERS; const { folk } = app; this.led = folk.led = new Led(folk); [this.group, this.hosts] = [this.led.men.slice(0, GROUP.length), this.led.men.slice(GROUP.length)]; this.first = this.group[0]; this.mowers = folk.men.filter(m => m.act === m.head.acts.kosit)
    this.sheaves = new Sheaves(app.land); app.scene.add(...this.sheaves.meshes); this.hand = folk.info.bones.indexOf('prop_a'); this.neck = folk.info.bones.indexOf('spine_03'); this.tracks = Object.fromEntries(Object.entries(ANSWERS).map(([k, a]) => [k, new Track(a.way)])); this.timers = []; this.turn = 0; this.state = ''; this.lift = 0; this.lying = { p: V(0, 0, 0), up: V(0, 1, 0) }; this.f = new T.Frustum()
  }

  // ---------------------------------------------------------------- время рассказа. Начали заново: всё, что ждало, забыто
  wait (left) { return new Promise(done => this.timers.push({ left, done })) }
  until (ready) { return new Promise(done => this.timers.push({ ready, done })) }
  fly (view) { if (!this.own) this.app.rig.fly(...view, { calm: this.app.calm }) }
  /** зритель сам взялся за камеру: дальше она без него не ездит, пока он не выберет */
  touched () { this.own = true }

  lay ({ at: [x, y], up, lift = 0 }) { this.lying.p.set(x, this.app.land.height(x, -y) + lift + 0.02, -y); this.lying.up.set(up[0], up[1], up[2]).normalize() }
  reset () {
    this.timers = []; this.turn++; this.state = 'сноп'; this.own = false; this.lift = this.raise = 0; this.answer = null; for (const m of this.mowers) m.gone = true; for (const m of this.hosts) m.gone = true
    GROUP.forEach(({ who, at: [u, v] }, i) => { const at = [AT[0] + u, AT[1] + v]; this.led.put(this.group[i], { at, az: azimuth(at, AT) + (i * 37 % 23 - 11), walk: /muzhik|baba|starik|paren/.test(who) ? 'tolpa' : 'idti', stand: i % 4 === 3 ? 'govorit' : 'stoit' }) }); this.led.put(this.first, { at: [AT[0] + 0.62, AT[1] + 0.2], az: 205 }); this.first.grip = GRIPS.high
    this.lay({ at: AT, up: [0.02, 1, 0.02] }); SHOCKS.forEach((q, i) => this.sheaves.set(i + 1, V(q.at[0], this.app.land.height(q.at[0], -q.at[1]), -q.at[1]), V(...q.up), 0.92))
  }

  async begin (again = false) {
    const { choice, stage } = this.app; choice.close(true); this.reset(); stage('ask'); this.place = AT; this.song(AT); choice.wait(AT, 7)
    if (!again) { this.mown = 0; choice.say('Последний сноп'); this.fly(NEAR); await this.wait(this.app.calm ? 4 : 8.5) }
    choice.cloud(1); this.fly(OVER); await this.wait(again ? 2.4 : 4.2)
    const { key, own } = await choice.ask({ line: 'Последний сноп. Кому его нести?', places: PLACES, from: OVER, byDefault: 'barin', minute: 60, aim: k => this.turnTo(k), hold: (f, k) => { this.first.grip = GRIPS[ANSWERS[k].grip]; this.raise = f } }); await this.carry(key, own)
  }

  // к чему зритель присматривается, туда и люди смотрят
  turnTo (key) { this.group.forEach((m, i) => { const at = [m.pos.x, -m.pos.z]; this.led.look(m, azimuth(at, key ? ANSWERS[key].at : AT), 0.08 + (i * 5 % 7) * 0.09) }) }

  async carry (key, own) {
    const { choice, stage } = this.app; const a = this.answer = ANSWERS[key]; const track = this.track = this.tracks[key]; this.own = false; this.state = 'несут'; this.first.grip = GRIPS[a.grip]; this.raise = 1; choice.say(own ? a.words.join('. ') : 'Понесли барину. Так делали всегда.'); if (!a.song) this.song(null)
    const row = a.row || GROUP.map(q => [q.back, q.off]); const go = this.group.slice(0, row.length); go.forEach((m, i) => { const [back, off] = row[i]; this.led.send(m, { track, back, off, home: a.homes[i], az: azimuth(a.homes[i], a.face), wait: 1.5 + back * 0.12 }) }); this.group.slice(go.length).forEach((m, i) => this.led.look(m, azimuth([m.pos.x, -m.pos.z], [-50, 8]), 1.6 + i * 0.3))
    await this.wait(0.9); this.fly(a.leave); await this.wait(2.6); choice.hush(); await this.wait(4.6)
    this.fly(a.come); this.state = 'в пути'; await this.until(() => this.first.task === null || this.first.task.end - this.first.task.s < 5); for (const h of a.hosts) { const m = this.hosts[h.i]; this.led.put(m, { at: h.from, az: azimuth(h.from, h.to), walk: 'idti', lift: h.lift }); this.led.send(m, { track: new Track([h.from, h.to]), wait: 0.6 + h.i * 0.5, v: 0.8 }) }
    await this.until(() => !this.first.task); await this.wait(0.7); this.lay(a.rest); this.raise = 0; await this.until(() => this.lift === 0); this.first.grip = null; this.state = 'донесли'; choice.wait(null); await this.wait(2.2); choice.close(); this.fadeSong(); await this.wait(3.2); stage('after', 'А если иначе?')
  }
  /** зритель передумал смотреть: вечер возвращается, люди остаются, где были */
  end () { this.timers = []; this.turn++; this.app.choice.close(); this.raise = 0; this.state = 'сноп'; this.app.stage('free') }

  // ---------------------------------------------------------------- песня идёт вместе с людьми
  song (at) { this.sings = at ? 1 : 0; this.tune() }
  fadeSong () { this.sings = 0.35; this.tune() }
  tune () { const s = this.app.zvuk?.list.find(q => q.id === 'pesnya'); if (!s) return; if (!this.score) { this.score = s; this.loud = s.gainTo; s.at = [[...AT]]; s.spot = null; s.next = Math.min(s.next, this.app.zvuk.ctx.currentTime + 0.5); s.went = true; s.wait = [3, 7] } s.gainTo = this.loud * this.sings; if (this.first && s.at[0]) { s.at[0][0] = this.first.pos.x; s.at[0][1] = -this.first.pos.z } }

  // ---------------------------------------------------------------- каждый кадр
  mow (dt) {      // дожинают последнюю полосу: рожь ложится волной
    if (this.mown === undefined || this.mown >= 1) return; const was = this.mown; this.mown = Math.min(1, was + dt / 4.5); if (Math.floor(this.mown * 28) === Math.floor(was * 28) && this.mown < 1) return
    const [x0, x1] = FIELD.x; const [y0, y1] = FIELD.y; const rows = []; for (let x = x0, i = 0; x < x1; x += 1.35, i++) { const f = clamp(this.mown * 1.45 - (i * 7 % 21) / 21 * 0.45); if (f > 0) rows.push([x + 0.675, y0, y0 + (y1 - y0) * f, 1.4]) } this.app.land.mow(rows, true)
  }
  seen () { const c = this.app.camera; this.f.setFromProjectionMatrix(m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); ball.center.copy(this.first.pos).y = this.first.at.y + 1; return this.f.intersectsSphere(ball) && c.position.distanceTo(ball.center) < 95 }
  step (dt) {
    if (!this.state) return; const t = U.uTime.value; const F = this.app.folk; for (const q of this.timers.slice()) { if (q.left !== undefined) q.left -= dt; if (q.left !== undefined ? q.left <= 0 : q.ready()) { this.timers.splice(this.timers.indexOf(q), 1); q.done() } }
    this.mow(dt); this.lift += clamp(this.raise - this.lift, -dt / 1.3, this.state === 'несут' ? dt / 0.6 : 1); this.first.arms = this.lift; this.led.step(dt)
    if (this.state === 'в пути' && this.first.task && !this.seen()) this.led.skip(this.answer.near)      // дорога длинная: пока их не видно, они проходят её
    const m = this.first; F.where(m, t); const far = this.app.camera.position.distanceTo(m.at); const size = 1.12 + 0.95 * smooth(40, 150, far)      // издали сноп чуть больше настоящего, иначе его не разглядеть
    if (m.grip === GRIPS.back) { F.point(m, this.hand, P.set(0.02, -0.16, -0.30), hold); const s = Math.sin(m.yaw); const c = Math.cos(m.yaw); tip.set(-s * 0.78, 0.62, -c * 0.78).normalize(); hold.addScaledVector(tip, -LONG * size * 0.42) } else if (m.grip) { F.point(m, this.hand, P.set(0, 0.02, 0), hold); F.point(m, this.hand, P.set(0, 0.6, 0), tip).sub(hold).normalize(); tip.y += 1.2; tip.normalize(); hold.addScaledVector(tip, -LONG * size * 0.16) }
    const k = smooth(0, 1, this.lift); if (m.grip) this.sheaves.set(0, P.copy(this.lying.p).lerp(hold, k), Q.copy(this.lying.up).lerp(tip, k).normalize(), size, true); else this.sheaves.set(0, this.lying.p, this.lying.up, size, true)
    if (this.state !== 'сноп') { const a = U.uAsk.value[4]; a.x = m.pos.x; a.y = m.pos.z } this.tune()
  }
}
const m4 = new T.Matrix4(); const ball = new T.Sphere(V(0, 0, 0), 5); const P = V(0, 0, 0); const Q = V(0, 0, 0); const hold = V(0, 0, 0); const tip = V(0, 1, 0)

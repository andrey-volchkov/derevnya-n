// Хоровод перед грозой: последний кадр 1898 года и всего XIX века. Просил Андрей 29 декабря 2026: единый кадр, знойный летний вечер, гулянье, а далеко на фоне надвигается туча. Музыку выбрал он же: Рахманинов, «Остров мёртвых».
// 30 декабря 2026 построен заново по его отзыву: «ничего не меняется, просто статичный хоровод», у музыки нет финала, не хватает драматизма. Теперь один план на две минуты сорок, и в нём есть начало, середина и конец:
//   0…42      праздник. Начинаем с отражения в пруду, поднимаем глаза: круг у костра. Музыка вступает на SONG почти незаметно
//   42…83     первый гром ложится на шов музыки. Взлетели галки, по деревне идёт тень тучи, зрители расходятся. Круг пока ходит, всё быстрее
//   83…124    круг размыкается, вожак уводит всех по гребню берега против последней полосы заката. Камера опустилась к самой воде. Три удара оркестра: три молнии, после третьей костёр гаснет
//   124…152   тишина и последние такты пьесы. Цепочка скрывается за краем оврага, последним уходит ребёнок. Полоса света закрывается вместе с последней нотой, приходит дождь
// Ничего поверх экрана: темнеет оттого, что туча дошла до солнца.
//   const h = new Horovod(app, fest); await h.go()      // fest это люди и костёр (prazdnik.js). go кончается, когда кадр доигран или его пропустили
//   h.step(dt)      // каждый кадр, после камеры. После конца тоже: туча стоит, идёт дождь, вдали поблёскивает
//   h.gone()        // вернуть обычный вечер: зовут, когда деревни в кадре нет
import { U, V, clamp, smooth, sunDir } from './core.js'
import { Groza, STRIKES, curve } from './groza.js'
import { FIRE as HEARTH } from './prazdnik.js'
import { SUNSET } from './years.js'

// ---------------------------------------------------------------- время кадра, секунды. Сдвинули SONG: всё, что под музыкой, едет вместе с ней. Швы и удары: groza-1898 в ../../звук/muzyka.js
const SONG = 14; const THUNDER = SONG + 28.01; const PUSH = THUNDER + 54.7; const HITS = [PUSH + 18.08, PUSH + 21.48, PUSH + 24.2]; const HUSH = PUSH + 27.8; const LAST = PUSH + 28.83; const OFF = LAST + 26.6; const END = OFF + 9
const OPEN = 83      // круг размыкается
const MELT = 2.6      // сколько тает прежняя картина
export const PIECE = 'groza-1898'; const DANCE = 'posle-1898'

// ---------------------------------------------------------------- камера: секунда, где стоит [на восток, на север, вверх], куда смотрит, угол объектива. Вода на -5.5
const PATH = [[-2, 24, -106, -4.35, -10, -40, -20, 30], [2.5, 24, -106, -4.35, -10, -40, -19.5, 30], [13, 23.4, -105.2, -4.3, -12, -30, 2.0, 30], [42, 16.5, -98.5, -4.3, -12.5, -34, 4.2, 30], [68, 9.5, -89, -4.5, -12.5, -41, 4.6, 34], [90, 1, -81.5, -4.75, -16, -45, 4.4, 42], [107, -6.5, -78.2, -4.86, -23, -46, 4.8, 48], [122, -12, -76.2, -4.9, -28.5, -46, 4.6, 49], [143, -23.6, -70.6, -4.9, -48, -47, 2.4, 37], [162, -26.4, -68.9, -4.88, -51, -47, 2.2, 35]]
const shotAt = t => [1, 2, 3, 4, 5, 6, 7].map(k => curve(PATH, t, k)); const FINAL = shotAt(1e3); const FIRST = shotAt(-2)
export const VIEW = { name: 'Пруд', at: FIRST.slice(0, 2), z: FIRST[2], to: FIRST.slice(3, 5), rise: 0, move: [0, 0, 0] }

// ---------------------------------------------------------------- ход света и грозы: [секунда, значение], между точками плавно
const track = list => t => { const i = list.findIndex(q => q[0] > t); if (i < 0) return list.at(-1)[1]; if (!i) return list[0][1]; const [a, b] = [list[i - 1], list[i]]; return a[1] + (b[1] - a[1]) * smooth(a[0], b[0], t) }
const DARK = track([[44, 0], [72, 0.34], [100, 0.74], [HITS[2], 0.90], [OFF - 6, 0.95], [OFF + 2, 1]])       // 0 золотой закат, 1 предгрозовые сумерки
const FRONT = track([[52, -330], [73, 190]])                                             // докуда дошёл край тени, метры вдоль её хода: от церкви через деревню и пруд к нам
const HIGH = track([[0, 0.12], [THUNDER, 0.17], [62, 0.30], [84, 0.52], [104, 0.78], [HITS[2], 1.02], [OFF, 1.10]])      // высота тучи над горизонтом
const WIDE = track([[0, 0.26], [THUNDER, 0.42], [62, 0.72], [84, 1.15], [104, 1.7], [HITS[2], 2.3], [OFF, 2.5]])      // её полуширина, радианы
const SIDE = track([[0, -0.08], [THUNDER, -0.12], [84, -0.24], [HITS[2], -0.42]])         // где её середина: от севера вправо
const GILT = track([[0, 1], [58, 0.95], [84, 0.45], [104, 0.12], [HITS[0], 0]])           // насколько верх тучи ещё освещён закатом
const SLIT = track([[0, 0.085], [82, 0.085], [108, 0.165], [HUSH + 6, 0.165], [OFF - 9, 0.10], [OFF + 1.5, -0.06]])      // щель под тучей у самого солнца: закрывается с последней нотой
const VEIL = track([[THUNDER, 0], [80, 0.8], [104, 1]])                                      // дождь под тучей вдалеке
const RAIN = track([[OFF - 1, 0], [OFF + 5, 0.55], [END, 0.8]])                             // дождь здесь
const FIRE = track([[0, 0.40], [50, 0.50], [70, 0.62], [100, 0.92], [HITS[0] - 0.1, 0.98], [HITS[0] + 0.9, 0.62], [HITS[1] - 0.1, 0.80], [HITS[1] + 0.8, 0.40], [HITS[2] - 0.1, 0.52], [HITS[2] + 1.1, 0.13], [HUSH + 5, 0.085], [OFF, 0.03], [OFF + 3, 0]])
const SMOKE = track([[HITS[0], 0], [HITS[2], 0.5], [HUSH + 3, 1.25], [OFF, 0.55], [END, 0.1]])
const WIND = track([[THUNDER + 3, 0], [58, 0.30], [72, 0.75], [86, 0.55], [102, 0.95], [HITS[2], 1.15], [HUSH + 1.5, 0.45], [138, 0.06], [OFF, 0.05], [END, 0.30]])
const PACE = track([[0, 0.52], [46, 0.58], [68, 0.92], [OPEN - 1, 1.28], [HITS[2], 1.32], [HUSH + 4, 1.12], [150, 1.05]])
// звуки праздника: сначала их много, к вершине музыки не остаётся ни одного, и костра тоже
const VOICE = track([[0, 0], [2.5, 1], [THUNDER - 2, 1], [58, 0.5], [74, 0.12], [OPEN, 0]]); const TALK = track([[0, 0], [3, 1], [THUNDER, 1], [52, 0.75], [70, 0.2], [78, 0]]); const LAUGH = track([[0, 0], [3, 1], [THUNDER - 1, 1], [THUNDER + 1.5, 0]]); const BELLS = track([[0, 0], [0.8, 0.9], [15, 0.8], [27, 0]])
const HEARD = track([[0, 1], [THUNDER, 1], [66, 0.5], [OPEN - 1, 0]]); const CRICKETS = track([[0, 1], [THUNDER - 1, 0.9], [THUNDER + 2.5, 0.25], [66, 0]]); const REST = track([[SONG + 6, 1], [THUNDER, 0.7], [70, 0]])
const BREATH = track([[THUNDER, 0.8], [62, 1.5], [78, 0.9], [92, 0], [HUSH + 0.5, 0], [HUSH + 5, 0.55], [OFF, 0.5], [END, 1.1]])
// вспышки: [секунда, от середины тучи вбок, сила, через сколько дойдёт гром, насколько он громкий; ноль: не слышно]. Первый гром ложится ровно на шов музыки
const BOLTS = [[THUNDER - 5.2, 0.10, 0.40, 5.2, 0.45], [56.5, -0.10, 0.5, 4.4, 0.45], [66, 0.12, 0.6, 3.8, 0.5], [77.5, -0.14, 0.7, 3.2, 0.45], [90, 0.06, 0.8, 0, 0], [98.6, -0.08, 0.9, 0, 0], [106.8, 0.05, 1.0, 0, 0], [111.6, -0.10, 0.9, 0, 0], ...HITS.map((t, i) => [t, 0, [1.7, 1.9, 2.4][i], 0.3, [1, 1, 0][i], i]), [HUSH + 9, 0.2, 0.55, 0, 0], [OFF - 11, -0.1, 0.35, 0, 0], [OFF + 3.4, 0.05, 0.6, 3.6, 0.4]]
// звуки, которые звучат один раз: [секунда, имя, громкость]
const ONCE = [[9.5, 'horovod-rzhet', 0.7], [THUNDER + 0.5, 'horovod-galki', 1], [THUNDER + 1.6, 'horovod-laj', 0.9], [51, 'horovod-laj', 0.6], [63.5, 'horovod-vorota', 0.6], [HITS[2] + 0.25, 'horovod-raskat', 0.6]]
const COLD = [0.26, 0.42, 0.95]; const LATER = [15, 27]
const pulse = (t, a, up, down) => t < a ? 0 : (t < a + up ? (t - a) / up : Math.exp(-(t - a - up) / down))

// предгрозовой свет, теми же именами, что в nebo.js: сине-серый, у самого горизонта последняя щель заката
const EVE = SUNSET.eve.map((c, i) => c.map(x => x * 0.80)); EVE[1] = [1.25, 0.34, 0.08]; EVE[3] = [0.80, 0.25, 0.10]; EVE[5] = [0.10, 0.04, 0.03]
const STORM = { uSunC: [0.05, 0.035, 0.04], uSkyC: [0.125, 0.165, 0.33], uLowC: [0.055, 0.065, 0.12], uHazeA: [0.050, 0.070, 0.135], uHazeB: [0.13, 0.095, 0.115], uMist: [-3.4, 2.2, 0.006], uHaze: [70, 520, 0.80], uLamp: 0.6, uFall: 0, uShade: 0.8, sky: EVE }
const STRIKE = STRIKES.map(q => q.az); const back = V(0, 0, 0); const blue = V(0, 0, 0); const LINE = 'На Успенье гуляла вся деревня'

export class Horovod {
  constructor (app, fest) { this.app = app; this.fest = fest; this.on = false; this.live = false; this.t = 0; this.age = 0; this.bolts = []; this.bolt = null; fest.krug.time({ open: OPEN, pace: PACE }) }
  /** занят ли экран: пока идёт кадр, кнопок нет, только «Пропустить» (app.playing) */
  hurry () {}
  /** молнии, лодка, дождь: собрать и подготовить, пока зритель думает над ответом */
  async ready () { this.storm ??= new Groza(this.app, HEARTH); await this.storm.ready() }

  go () {
    const { app, fest } = this; const { nebo, kadry, rig } = app; this.storm ??= new Groza(app, HEARTH); this.t = 0; this.age = 0; this.off = 0; this.on = this.live = true; this.bolts = BOLTS.slice(); this.cues = ONCE.slice(); this.owed = []; this.sung = false; this.next = END + LATER[0]; this.calm = U.uCalm.value
    // прежняя картина тает, под ней уже другой день: солнце ещё не село
    app.draw(); kadry.keep(MELT, 0.02); nebo.mood = STORM; EVE.forEach((c, i) => U.uSkyE.value[i].set(...c)); this.light(0); this.plain ??= rig.own; const land = app.land; VIEW.rise = FIRST[5] - land.height(FIRST[3], -FIRST[4]); rig.own = { ...this.plain, prud: VIEW }; kadry.key = null; rig.jump('prud'); kadry.clear(); rig.lock = true
    fest.light(true); this.storm.light(true); document.body.classList.add('film'); app.choice.say(''); this.dance(); this.step(0); return new Promise(done => { this.done = done })
  }
  /** свет сам: nebo.step его не трогает, потому что evening стоит там же */
  light (k) { const { nebo } = this.app; nebo.sky(k); nebo.light(k); nebo.evening = k }

  skip () { if (!this.on) return; const { app } = this; app.draw(); app.kadry.keep(1.6); this.t = END; this.bolts = []; this.cues = []; this.owed = []; app.tune?.fading?.(1.5); app.tune?.now?.key === PIECE ? app.tune.out(3) : app.chant?.('out', 2); this.sung = true; this.finish() }
  finish () {
    if (!this.on) return; this.on = false; const { app } = this; const { rig, land } = app; document.body.classList.remove('film'); rig.lock = false
    // кадр остаётся на месте: та же точка, тот же угол, дальше как любой кадр года
    const [x, y, z, a, b, h, lens] = FINAL; const near = Math.tan(app.wide * Math.PI / 360) / Math.tan(lens * Math.PI / 360); const view = { name: 'Пруд', at: [x, y], z, to: [a, b], rise: h - land.height(a, -b), near, move: [-0.5, 0.03, 0.6], sec: 46 }
    rig.own = { ...this.plain, prud: view }; app.lens(app.wide); rig.put(V(x, z, -y), V(a, h, -b), view); app.kadry.key = 'prud'; app.kadry.mark?.('prud'); app.kadry.clear(); this.done?.()
  }
  /** деревня снова обычная. Небо и свет дальше ведёт тот, кто позвал */
  gone () {
    if (!this.live) return; const { app } = this; const { nebo } = app; if (this.on) { this.on = false; document.body.classList.remove('film'); app.rig.lock = false } this.live = false; app.rig.own = this.plain; this.plain = null; this.fest.light(false); this.storm.light(false); app.tune?.fading?.(1); if (app.tune?.now?.key === PIECE) app.tune.out(2)
    U.uTucha.value.z = 0; U.uSumrak.value.w = 0; U.uVeter.value = 0; U.uFlash.value.z = 0; U.uBolt.value.set(1, 1, 1, 5.5); this.bolt = null; this.lit = false; U.uCalm.value = this.calm; nebo.mood = null; const k = nebo.ground; const s = nebo.k; nebo.wear(k > 0.5 ? nebo.plain() : nebo.bright()); SUNSET.eve.forEach((c, i) => U.uSkyE.value[i].set(...c)); nebo.ground = nebo.k = -1; nebo.light(k); nebo.sky(s)
  }

  // ---------------------------------------------------------------- каждый кадр
  step (dt) {
    if (!this.live) return; const { app, fest } = this; const { tune } = app; const was = this.t; this.age += dt
    if (this.on) {
      // запись идёт по своим часам: картинка подстраивается под неё, а не наоборот
      const n = tune?.now; const at = n?.key === PIECE && !n.trial && tune.at(n) > 0.2 ? SONG + tune.at(n) : null; this.t += dt + (at === null ? 0 : clamp((at - this.t) * dt * 1.5, -0.5 * dt, 2 * dt))
      if (was < 5.4 && this.t >= 5.4) app.choice.say(LINE); if (was < 12.5 && this.t >= 12.5) app.choice.say('')
      if (!this.sung && this.t >= SONG) { this.sung = true; this.music() } while (this.cues.length && this.t >= this.cues[0][0]) { const [, id, k] = this.cues.shift(); this.call(id, k) } this.camera(); if (this.t >= END) { this.t = END; this.finish() }
    }
    const { t } = this; const wind = WIND(t); const gust = wind * (0.78 + 0.22 * Math.sin(this.age * 0.9) * Math.sin(this.age * 0.37 + 1)); if (this.on || dt === 0 || this.last !== t || this.lit) { const k = DARK(t); if (this.lit) { app.nebo.ground = -1; this.lit = false; app.nebo.light(k) } if (k !== app.nebo.k) this.light(k) } this.last = t
    fest.k = FIRE(t); fest.breeze.value = gust * 1.15; fest.now = t; Object.assign(fest.voice, { song: this.his && t < OFF ? 0 : VOICE(t), crickets: CRICKETS(t), rest: REST(t), wind: BREATH(t), fire: HEARD(t), more: { 'horovod-govor': TALK(t), 'horovod-smeh': LAUGH(t), 'horovod-deti': TALK(t), 'horovod-zvon': BELLS(t), 'horovod-dozhd': RAIN(t) } })
    U.uVeter.value = gust; U.uCalm.value = this.calm * (1 - 0.72 * clamp(wind)) * (1 - 0.5 * RAIN(t)); U.uSumrak.value.set(0.24, 0.971, FRONT(t), t < 50 ? 0 : 34)
    // камера ушла в небо, назад к вопросу: туча расходится, пока её не видно
    if (app.nebo.on && !this.on) { this.off += (1 - this.off) * (1 - Math.exp(-dt * 0.9)); U.uSkyE.value.forEach((c, i) => c.lerp(back.set(...SUNSET.eve[i]), 1 - Math.exp(-dt * 0.9))) }
    this.cloud(t); this.shoot(dt); this.storm.step(t, this.age, { wind, smoke: SMOKE(t), rain: RAIN(t) * (1 - this.off), bolt: this.bolt?.n === undefined ? null : [this.bolt.n, this.flare] })
  }
  camera () {
    const { app } = this; const { camera } = app; const [x, y, z, a, b, h, lens] = shotAt(this.t); const { age } = this; const sea = 0.030 + 0.030 * WIND(this.t); const bob = sea * Math.sin(age * 0.55) + 0.4 * sea * Math.sin(age * 0.93); app.lens(lens); camera.position.set(x, z + bob, -y); camera.up.set(0.006 * Math.sin(age * 0.41) * (1 + 1.4 * WIND(this.t)), 1, 0); camera.lookAt(a, h + bob * 0.4, -b); camera.up.set(0, 1, 0); camera.updateMatrixWorld()
  }
  // туча: место, высота, ширина, отсвет заката; низ, дождь, её собственное время
  cloud (t) { const w = this.age + 0.3 * t; U.uTucha.value.set(SIDE(t), HIGH(t) * (1 - this.off), WIDE(t), GILT(t)); U.uTuchaB.value.set(0.055 + 0.020 * smooth(THUNDER, HITS[0], t), VEIL(t), w, SLIT(t)); this.app.view.heaven() }
  // своя плясовая зрителя вместо нашей: двух хороводов сразу не надо
  dance () { this.his = !!this.app.chant?.('in', undefined, DANCE) }
  /** звук включили уже посреди кадра */
  heard () { if (this.on && this.t < SONG) this.dance() }
  music () { const { app } = this; const { tune } = app; if (tune?.has(PIECE) && app.zvuk?.on) app.chant('in', undefined, PIECE); else if (tune?.now?.key === DANCE) tune.out(OPEN - SONG - 6) }
  /** звук, который звучит один раз */
  call (id, k) { const z = this.app.zvuk; const s = z?.list.find(q => q.id === id); if (s) { s.gain.gain.value = s.gainTo * k; z.once(id) } }

  // вспышки внутри тучи и гром. Молнию целиком видно только на трёх ударах оркестра. После конца кадра изредка тоже
  shoot (dt) {
    const { app, t } = this; const f = U.uFlash.value; if (this.on) while (this.bolts.length && t >= this.bolts[0][0]) { const [, side, force, late, loud, n] = this.bolts.shift(); this.strike(side, force, n); if (loud) this.owed.push([late, loud]) }
    else if ((this.next -= dt) < END) { this.next = END + LATER[0] + (LATER[1] - LATER[0]) * Math.random(); this.strike(0.5 * (Math.random() - 0.5), 0.4 + 0.4 * Math.random()); if (Math.random() < 0.5) this.owed.push([4 + 2 * Math.random(), 0.25 + 0.2 * Math.random()]) }
    for (const q of this.owed) if ((q[0] -= dt) <= 0 && !q.done) { q.done = true; this.call('grom', q[1]) } this.owed = this.owed.filter(q => !q.done)
    const b = this.bolt; if (!b) return; b.t += dt; const near = b.n !== undefined; const k = near ? pulse(b.t, 0, 0.03, 0.10) + 0.8 * pulse(b.t, 0.21, 0.03, 0.09) + 0.55 * pulse(b.t, 0.40, 0.04, 0.42) : 0.6 * pulse(b.t, 0, 0.05, 0.08) + pulse(b.t, 0.17, 0.04, 0.13) + 0.4 * pulse(b.t, 0.50, 0.05, 0.25); const over = b.t > 2.4; this.flare = over ? 0 : k
    f.set(near ? STRIKE[b.n] : SIDE(t) + b.side, near ? 0.30 : Math.min(HIGH(t) * 0.45, 0.24), over ? 0 : b.k * k, near ? 0.42 : 0.045); if (over) { this.bolt = null; return }
    // близкая молния на миг освещает и землю
    const g = b.k * k * (near ? 0.30 : 0.035 * smooth(80, 100, t)); if (g > 0.002) { this.lit = true; U.uSkyC.value.add(blue.set(0.62, 0.72, 1.05).multiplyScalar(g)); U.uLowC.value.add(blue.multiplyScalar(0.35)); U.uHazeA.value.add(blue.multiplyScalar(0.5)); U.uHazeB.value.add(blue) }
  }
  strike (side, k, n) { this.bolt = { t: 0, side: side * Math.min(WIDE(this.t), 1), k, n }; U.uBolt.value.set(...COLD, n === undefined ? 7 : 2.6) }
}
export { SONG, THUNDER, PUSH, HITS, HUSH, LAST, OFF, END }

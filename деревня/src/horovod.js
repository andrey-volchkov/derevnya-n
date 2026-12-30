// Хоровод перед грозой: последний кадр 1898 года и всего XIX века. Просил Андрей 29 декабря 2026: единый кадр, знойный летний вечер, гулянье, а далеко на фоне надвигается туча. Музыку выбрал он же: Рахманинов, «Остров мёртвых».
// Третья версия, 30 декабря 2026. Вторую, с тремя ударами, молниями и уходом цепочкой, он отклонил: «слишком как-то пафосно», «должна быть ощущение какой-то тревоги, надвигающейся, трудноуловимой». Поэтому:
//   самой грозы нет. Праздник идёт до последней секунды, никто не уходит, молний не видно, гром слышен один раз, когда музыка уже кончилась
//   0…34      праздник: сперва в отражении, потом взгляд поднимается. Музыка вступает на SONG почти незаметно
//   15…73     приметы, по одной: ласточки стелются над водой, разом смолкли кузнечики, молча снялись галки, ребятишки побежали от воды, люди один за другим повернулись к туче и замерли. Золотой свет ушёл, прошёл один порыв ветра. Хоровод ничего не замечает
//   73…98     безветрие. Камера отходит назад, а объектив в ту же меру сужается: круг остаётся такого же размера, а туча и церковь за ним растут
//   98…122    взгляд опускается в пруд: опрокинутый праздник в тёмной воде. С последней нотой падает первая капля
// Ничего поверх экрана: темнеет оттого, что туча дошла до солнца.
//   const h = new Horovod(app, fest); await h.go()      // fest это люди и костёр (prazdnik.js). go кончается, когда кадр доигран или его пропустили
//   h.step(dt)      // каждый кадр, после камеры. После конца тоже: туча стоит, накрапывает, вдали поблёскивает
//   h.gone()        // вернуть обычный вечер: зовут, когда деревни в кадре нет
import { U, V, clamp, smooth } from './core.js'
import { Groza, curve } from './groza.js'
import { FIRE as HEARTH } from './prazdnik.js'
import { SUNSET } from './years.js'

// ---------------------------------------------------------------- время кадра, секунды. Сдвинули SONG: всё, что под музыкой, едет вместе с ней. Кусок и шов: groza-1898 в ../../звук/muzyka.js
const SONG = 10; const SEAM = SONG + 48.11; const WAVE = SEAM + 10.5; const HUSH = SEAM + 15; const LAST = SEAM + 53.5; const END = LAST + 10.5      // шов; последняя волна оркестра; за ней затишье; кончилась последняя нота
const MELT = 2.6      // сколько тает прежняя картина
export const PIECE = 'groza-1898'; const DANCE = 'posle-1898'

// ---------------------------------------------------------------- камера: секунда, где стоит [на восток, на север, вверх], куда смотрит, и сколько метров вокруг костра помещается от середины кадра до верха. Вода на -5.5
// объектив считается из последнего числа: пока оно почти не меняется, круг остаётся одного размера, как бы далеко камера ни отошла
const PATH = [[-2, 5.2, -81.4, -4.35, -4.5, -45.5, -18.6, 15.2], [2.2, 5.2, -81.4, -4.35, -4.5, -45.5, -18.2, 15.2], [12.5, 5.5, -82, -4.3, -5, -45.5, 2.4, 15.2], [30, 7.4, -84.4, -4.3, -5, -45.5, 4.0, 15.0], [50, 10, -89, -4.3, -4.4, -45.5, 4.6, 14.8], [HUSH, 13.1, -99.4, -4.3, -3.2, -45.5, 5.6, 14.6], [94, 15, -108.6, -4.3, -2.0, -45.5, 6.0, 14.6], [98, 15.15, -109.1, -4.3, -1.9, -45.5, 5.6, 14.6], [LAST - 1.5, 15.3, -109.5, -4.3, -1.5, -45.5, -11.4, 14.8], [END, 15.3, -109.5, -4.3, -1.5, -45.5, -11.8, 14.8]]
const shotAt = t => { const q = [1, 2, 3, 4, 5, 6, 7].map(k => curve(PATH, t, k)); q[6] = 360 / Math.PI * Math.atan(q[6] / Math.hypot(q[0] - HEARTH[0], q[1] - HEARTH[1])); return q }; const FINAL = shotAt(1e3); const FIRST = shotAt(-2)
export const VIEW = { name: 'Пруд', at: FIRST.slice(0, 2), z: FIRST[2], to: FIRST.slice(3, 5), rise: 0, move: [0, 0, 0] }

// ---------------------------------------------------------------- ход света и приметы: [секунда, значение], между точками плавно
const track = list => t => { const i = list.findIndex(q => q[0] > t); if (i < 0) return list.at(-1)[1]; if (!i) return list[0][1]; const [a, b] = [list[i - 1], list[i]]; return a[1] + (b[1] - a[1]) * smooth(a[0], b[0], t) }
const DARK = track([[44, 0], [66, 0.30], [86, 0.66], [LAST, 0.80]])                          // 0 золотой закат, 1 предгрозовые сумерки
const FRONT = track([[54, -330], [76, 190]])                                             // докуда дошёл край тени, метры вдоль её хода: от церкви через деревню и пруд к нам
const HIGH = track([[0, 0.10], [40, 0.13], [62, 0.17], [84, 0.25], [LAST, 0.34]])        // высота тучи над горизонтом
const WIDE = track([[0, 0.26], [40, 0.34], [62, 0.52], [84, 0.80], [LAST, 1.0]])         // её полуширина, радианы
const SIDE = track([[0, -0.08], [50, -0.13], [LAST, -0.24]])                             // где её середина: от севера вправо
const GILT = track([[0, 1], [52, 0.95], [70, 0.7], [90, 0.34], [LAST, 0.16]])            // насколько верх тучи ещё освещён закатом
const VEIL = track([[44, 0], [80, 0.6], [LAST, 0.9]])                                      // дождь под тучей вдалеке
const RAIN = track([[LAST + 3, 0], [END + 6, 0.10]])                                     // дождь здесь: едва начался
const FIRE = track([[0, 0.40], [56, 0.50], [HUSH, 0.52], [98, 0.42], [END, 0.36]])
const WIND = track([[WAVE - 9, 0], [WAVE - 2.5, 0.55], [WAVE + 1, 0.62], [HUSH + 1.5, 0.08], [HUSH + 7, 0], [LAST + 2, 0], [END, 0.10]])      // один порыв, вместе с волной оркестра
const STILL = track([[HUSH + 2, 0], [94, 1]])                                             // безветрие: вода становится зеркалом
const PACE = track([[0, 0.62], [38, 0.60], [60, 0.48], [82, 0.32], [LAST, 0.24]])           // как быстро идёт круг, метров в секунду
// звуки праздника: сначала их много, потом они уходят по одному и глохнут, как под водой (HOLLOW, герц). К затишью не остаётся ни одного, и костра тоже
const VOICE = track([[0, 0], [2.5, 1], [38, 1], [54, 0.6], [68, 0]]); const TALK = track([[0, 0], [3, 1], [44, 1], [54, 0.5], [63, 0]]); const LAUGH = track([[0, 0], [3, 1], [34, 1], [41, 0]]); const KIDS = track([[0, 0], [3, 1], [40, 1], [45, 0]]); const BELLS = track([[0, 0], [0.8, 0.9], [13, 0.8], [25, 0]])
const HEARD = track([[0, 1], [48, 1], [HUSH - 2, 0]]); const CRICKETS = track([[0, 1], [33.6, 1], [34.3, 0]]); const REST = track([[SONG + 6, 1], [36, 0.7], [56, 0]])
const BREATH = track([[40, 0.8], [WAVE - 9, 0.7], [WAVE, 1.3], [HUSH + 3, 0], [LAST + 1, 0], [LAST + 6, 0.5], [END, 0.8]]); const HOLLOW = track([[36, Math.log(18000)], [66, Math.log(420)], [LAST - 6, Math.log(420)], [LAST - 3, Math.log(18000)]])
// зарницы внутри тучи: [секунда, от середины тучи вбок, сила, через сколько дойдёт гром, насколько он громкий; ноль: не слышно]. Гром слышен один раз, после последней ноты
const BOLTS = [[24, 0.10, 0.22, 0, 0], [40.5, -0.10, 0.30, 0, 0], [51, 0.14, 0.26, 0, 0], [60.4, -0.05, 0.40, 0, 0], [HUSH + 4, 0.12, 0.50, 0, 0], [87, -0.12, 0.42, 0, 0], [95.6, 0.05, 0.55, 0, 0], [LAST + 2.6, 0.02, 0.5, 2.4, 0.34]]
// звуки, которые звучат один раз: [секунда, имя, громкость]
const ONCE = [[8.4, 'horovod-rzhet', 0.6], [36.9, 'horovod-galki', 0.5], [42.6, 'horovod-laj', 0.55], [LAST, 'horovod-kaplya', 1], [LAST + 2.6, 'horovod-kapli', 1]]
const COLD = [0.26, 0.42, 0.95]; const LATER = [16, 30]
const pulse = (t, a, up, down) => t < a ? 0 : (t < a + up ? (t - a) / up : Math.exp(-(t - a - up) / down))

// предгрозовой свет, теми же именами, что в nebo.js: сине-серый, у самого горизонта последняя щель заката
const EVE = SUNSET.eve.map((c, i) => c.map(x => x * 0.80)); EVE[1] = [1.25, 0.34, 0.08]; EVE[3] = [0.80, 0.25, 0.10]; EVE[5] = [0.10, 0.04, 0.03]
const STORM = { uSunC: [0.05, 0.035, 0.04], uSkyC: [0.125, 0.165, 0.33], uLowC: [0.055, 0.065, 0.12], uHazeA: [0.050, 0.070, 0.135], uHazeB: [0.13, 0.095, 0.115], uMist: [-3.4, 2.2, 0.006], uHaze: [70, 520, 0.80], uLamp: 0.6, uFall: 0, uShade: 0.8, sky: EVE }
const back = V(0, 0, 0); const blue = V(0, 0, 0); const LINE = 'На Успенье гуляла вся деревня'

export class Horovod {
  constructor (app, fest) { this.app = app; this.fest = fest; this.on = false; this.live = false; this.t = 0; this.age = 0; this.bolts = []; this.bolt = null; fest.krug.time(PACE) }
  /** занят ли экран: пока идёт кадр, кнопок нет, только «Пропустить» (app.playing) */
  hurry () {}
  /** ласточки, галки, лодка, дождь: собрать и подготовить, пока зритель думает над ответом */
  async ready () { this.storm ??= new Groza(this.app); await this.storm.ready() }

  go () {
    const { app, fest } = this; const { nebo, kadry, rig } = app; this.storm ??= new Groza(app); this.t = 0; this.age = 0; this.off = this.after = 0; this.on = this.live = true; this.bolts = BOLTS.slice(); this.cues = ONCE.slice(); this.owed = []; this.sung = false; this.next = END + LATER[0]; this.calm = U.uCalm.value
    // прежняя картина тает, под ней уже другой день: солнце ещё не село
    app.draw(); kadry.keep(MELT, 0.02); nebo.mood = STORM; EVE.forEach((c, i) => U.uSkyE.value[i].set(...c)); this.light(0); this.plain ??= rig.own; const land = app.land; VIEW.rise = FIRST[5] - land.height(FIRST[3], -FIRST[4]); rig.own = { ...this.plain, prud: VIEW }; kadry.key = null; rig.jump('prud'); kadry.clear(); rig.lock = true
    fest.light(true); this.storm.light(true); document.body.classList.add('film'); app.choice.say(''); this.dance(); this.step(0); return new Promise(done => { this.done = done })
  }
  /** свет сам: nebo.step его не трогает, потому что evening стоит там же */
  light (k) { const { nebo } = this.app; nebo.sky(k); nebo.light(k); nebo.evening = k }

  skip () { if (!this.on) return; const { app } = this; app.draw(); app.kadry.keep(1.6); this.t = END; this.bolts = []; this.cues = []; this.owed = []; app.tune?.fading?.(1.5); app.tune?.now?.key === PIECE ? app.tune.out(3) : app.chant?.('out', 2); this.sung = true; app.zvuk?.muffle(18000); this.finish() }
  finish () {
    if (!this.on) return; this.on = false; const { app } = this; const { rig, land } = app; document.body.classList.remove('film'); rig.lock = false
    // кадр остаётся на месте: та же точка, тот же угол, дальше как любой кадр года
    const [x, y, z, a, b, h, lens] = FINAL; const near = Math.tan(app.wide * Math.PI / 360) / Math.tan(lens * Math.PI / 360); const view = { name: 'Пруд', at: [x, y], z, to: [a, b], rise: h - land.height(a, -b), near, move: [-0.5, 0.03, 0.6], sec: 46 }
    rig.own = { ...this.plain, prud: view }; app.lens(app.wide); rig.put(V(x, z, -y), V(a, h, -b), view); app.kadry.key = 'prud'; app.kadry.mark?.('prud'); app.kadry.clear(); this.done?.()
  }
  /** деревня снова обычная. Небо и свет дальше ведёт тот, кто позвал */
  gone () {
    if (!this.live) return; const { app } = this; const { nebo } = app; if (this.on) { this.on = false; document.body.classList.remove('film'); app.rig.lock = false } this.live = false; app.rig.own = this.plain; this.plain = null; this.fest.light(false); this.storm.light(false); app.tune?.fading?.(1); if (app.tune?.now?.key === PIECE) app.tune.out(2); app.zvuk?.muffle(18000)
    U.uTucha.value.z = 0; U.uSumrak.value.w = 0; U.uVeter.value = 0; U.uFlash.value.z = 0; U.uBolt.value.set(1, 1, 1, 5.5); this.bolt = null; U.uCalm.value = this.calm; nebo.mood = null; const k = nebo.ground; const s = nebo.k; nebo.wear(k > 0.5 ? nebo.plain() : nebo.bright()); SUNSET.eve.forEach((c, i) => U.uSkyE.value[i].set(...c)); nebo.ground = nebo.k = -1; nebo.light(k); nebo.sky(s)
  }

  // ---------------------------------------------------------------- каждый кадр
  step (dt) {
    if (!this.live) return; const { app, fest } = this; const { tune } = app; const was = this.t; this.age += dt
    if (this.on) {
      // запись идёт по своим часам: картинка подстраивается под неё, а не наоборот
      const n = tune?.now; const at = n?.key === PIECE && !n.trial && tune.at(n) > 0.2 ? SONG + tune.at(n) : null; this.t += dt + (at === null ? 0 : clamp((at - this.t) * dt * 1.5, -0.5 * dt, 2 * dt))
      if (was < 5 && this.t >= 5) app.choice.say(LINE); if (was < 12.5 && this.t >= 12.5) app.choice.say('')
      if (!this.sung && this.t >= SONG) { this.sung = true; this.music() } while (this.cues.length && this.t >= this.cues[0][0]) { const [, id, k] = this.cues.shift(); this.call(id, k) } this.camera(); if (this.t >= END) { this.t = END; this.finish() }
    }
    const { t } = this; const wind = WIND(t); const gust = wind * (0.78 + 0.22 * Math.sin(this.age * 0.9) * Math.sin(this.age * 0.37 + 1)); if (this.on || dt === 0 || this.last !== t) { const k = DARK(t); if (k !== app.nebo.k) this.light(k) } this.last = t
    fest.k = FIRE(t); fest.breeze.value = gust * 1.15; fest.now = t; Object.assign(fest.voice, { song: this.his && t < LAST ? 0 : VOICE(t), crickets: CRICKETS(t), rest: REST(t), wind: BREATH(t), fire: HEARD(t), more: { 'horovod-govor': TALK(t), 'horovod-smeh': LAUGH(t), 'horovod-deti': KIDS(t), 'horovod-zvon': BELLS(t), 'horovod-dozhd': 2.5 * RAIN(t) } }); if (this.on) app.zvuk?.muffle(Math.exp(HOLLOW(t)))
    U.uVeter.value = gust; U.uCalm.value = (this.calm + (1.16 - this.calm) * STILL(t)) * (1 - 0.72 * clamp(wind)) * (1 - 0.8 * RAIN(t)); U.uSumrak.value.set(0.24, 0.971, FRONT(t), t < 50 ? 0 : 34)
    // камера ушла в небо, назад к вопросу: туча расходится, пока её не видно
    if (app.nebo.on && !this.on) { this.off += (1 - this.off) * (1 - Math.exp(-dt * 0.9)); U.uSkyE.value.forEach((c, i) => c.lerp(back.set(...SUNSET.eve[i]), 1 - Math.exp(-dt * 0.9))) }
    this.cloud(t); this.shoot(dt); this.storm.step(t, this.age, { wind, rain: RAIN(t) * (1 - this.off), drop: this.on ? t - LAST : END - LAST + (this.after = (this.after || 0) + dt) })
  }
  camera () {      // покачивание к концу замирает: дальше кадр стоит
    const { app } = this; const { camera } = app; const [x, y, z, a, b, h, lens] = shotAt(this.t); const { age } = this; const rest = 1 - smooth(END - 4, END - 0.2, this.t); const sea = (0.030 + 0.030 * WIND(this.t)) * rest; const bob = sea * Math.sin(age * 0.55) + 0.4 * sea * Math.sin(age * 0.93); app.lens(lens); camera.position.set(x, z + bob, -y); camera.up.set(0.006 * Math.sin(age * 0.41) * (1 + 1.4 * WIND(this.t)) * rest, 1, 0); camera.lookAt(a, h + bob * 0.4, -b); camera.up.set(0, 1, 0); camera.updateMatrixWorld()
  }
  // туча: место, высота, ширина, отсвет заката; низ, дождь, её собственное время
  cloud (t) { const w = this.age + 0.3 * t; U.uTucha.value.set(SIDE(t), HIGH(t) * (1 - this.off), WIDE(t), GILT(t)); U.uTuchaB.value.set(0.055 + 0.015 * smooth(40, LAST, t), VEIL(t), w, 0.085); this.app.view.heaven() }
  // своя плясовая зрителя вместо нашей: двух хороводов сразу не надо
  dance () { this.his = !!this.app.chant?.('in', undefined, DANCE) }
  /** звук включили уже посреди кадра */
  heard () { if (this.on && this.t < SONG) this.dance() }
  music () { const { app } = this; const { tune } = app; if (tune?.has(PIECE) && app.zvuk?.on) app.chant('in', undefined, PIECE); else if (tune?.now?.key === DANCE) tune.out(HUSH - SONG - 4) }
  /** звук, который звучит один раз */
  call (id, k) { const z = this.app.zvuk; const s = z?.list.find(q => q.id === id); if (s) { s.gain.gain.value = s.gainTo * k; z.once(id) } }

  // зарницы внутри тучи и один дальний гром. После конца кадра изредка тоже
  shoot (dt) {
    const { app, t } = this; const f = U.uFlash.value; if (this.on) while (this.bolts.length && t >= this.bolts[0][0]) { const [, side, force, late, loud] = this.bolts.shift(); this.strike(side, force); if (loud) this.owed.push([late, loud]) }
    else if ((this.next -= dt) < END) { this.next = END + LATER[0] + (LATER[1] - LATER[0]) * Math.random(); this.strike(0.5 * (Math.random() - 0.5), 0.3 + 0.25 * Math.random()); if (Math.random() < 0.5) this.owed.push([4 + 2 * Math.random(), 0.18 + 0.12 * Math.random()]) }
    for (const q of this.owed) if ((q[0] -= dt) <= 0 && !q.done) { q.done = true; this.call('grom', q[1]) } this.owed = this.owed.filter(q => !q.done)
    const b = this.bolt; if (!b) return; b.t += dt; const k = 0.5 * pulse(b.t, 0, 0.10, 0.12) + pulse(b.t, 0.24, 0.09, 0.22) + 0.35 * pulse(b.t, 0.72, 0.08, 0.30); const over = b.t > 2.6; f.set(SIDE(t) + b.side, Math.min(HIGH(t) * 0.45, 0.20), over ? 0 : b.k * k, 0.045); if (over) this.bolt = null
  }
  strike (side, k) { this.bolt = { t: 0, side: side * Math.min(WIDE(this.t), 1), k }; U.uBolt.value.set(...COLD, 7) }
}
export { SONG, SEAM, WAVE, HUSH, LAST, END }

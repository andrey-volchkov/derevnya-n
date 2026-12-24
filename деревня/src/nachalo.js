// Начало фильма: чёрный экран и звуки перед рассветом, несколько строк пером, потом у околицы светает, и камера на уровне глаз проходит по деревне до сходки. Просил Андрей 24 декабря 2026: не вид сверху, а «ощущение изнутри».
// Темнота сделана в самой картине (PAGE.uFocus.w, её яркость), поверх экрана ничего не лежит. Туман и свет те же, что у живых страниц: nebo.wear.
//   app.start = new Nachalo(app)        // деревня собрана, на чёрном «Деревня N» и «Начать»
//   app.start.go()                      // нажали «Начать»
//   app.start.hurry(); app.start.skip() // следующая строка; «Пропустить»: сразу к вопросу года
import { T, U, V, clamp, smooth } from './core.js'
import { hand } from './chernila.js'
import { blend } from './stranica.js'
import { slide } from './nebo.js'
import { look } from './years.js'
import { tint } from './listy.js'
import { PAGE } from './village.js'

const DARK = 9; const HUSH = 3.2                  // сколько секунд темнота до первой строки, со звуком и без него
const PEN = 0.047; const STEPS = 13.4             // секунд на букву; за сколько до света начинают идти к нам вёдра (n-vedra: на 13,6 их ставят)
const DAWN = 17; const WALK = 33; const CREEP = 0.11      // рассвет, прогулка; как медленно камера плывёт, пока светает, м/с
const NEAR = 5.2                                  // ближе скольких метров к пути камеры прохожих нет: вблизи ни лица, ни шаг показывать нельзя
// lag: пауза перед строкой, stay: сколько она стоит, пока не началась следующая
const WORDS = [
  { say: 'Курская губерния, май 1800 года.', lag: 0, stay: 1.5 },
  { say: 'От Фатежа сюда полдня езды, а если прошёл дождь, то и весь день, и колёса потом отмывать в пруду.', lag: 0.5, stay: 1.9 },
  { say: 'Проезжий спросит, как называется, кивнёт и через версту забудет. Таких деревень по этой дороге не одна сотня.', lag: 0.5, stay: 2.3 },
  { say: 'А мы в этой останемся. Проживём с ней сто пятьдесят лет, до самого 1950 года.', lag: 0.9, stay: 3.2 }
]
const pen = q => q.say.length * PEN; const long = q => q.lag + pen(q) + q.stay
const CUES = [[2, 'n-petuh'], [5.5, 'n-dver'], [10.5, 'n-zov']]
// где идёт камера и куда смотрит: [x, y, метров над землёй]
const PATH = [[7.2, -42.4, 0.9], [6.4, -37, 1.25], [7.2, -29, 1.55], [8.3, -20, 1.6], [9.6, -10, 1.65], [10.8, 0, 1.7], [11.4, 7, 1.9], [10.4, 13, 2.3]]
const GAZE = [[12.4, -31, 1.7], [11.6, -26, 1.8], [9.6, -13, 1.8], [10.4, -4, 1.8], [12, 6, 2.0], [9, 17, 2.4], [-2, 25, 2.2], [-9.2, 27.5, 1.3]]
const PAILS = [['vedro_polnoe', 7.75, -39.45, 30], ['vedro_polnoe', 8.45, -39.0, 75], ['koromyslo', 8.35, -39.6, 20]]
const SHE = { no: 8, at: [9.0, -36.9], az: 338 }      // та, что несла: стоит спиной к нам, переводит дух. Из людей рассказа (kolodec.js), до ответа она свободна

const even = sky => sky.map((c, i) => i === 5 ? [0, 0, 0] : i === 1 ? sky[0] : i === 3 ? sky[2] : i === 8 ? sky[7] : i === 10 ? sky[9] : i === 13 ? sky[12] : c)
// небо в тумане: k это насколько оно того же цвета, что и сам туман
const fog = (sky, c, k) => sky.map((q, i) => q.map((x, j) => i === 5 ? 0 : x + (c[j] - x) * k))
// свет: синяя мгла в трёх шагах, виден плетень, розовеет и видна изба, солнце сквозь туман, день без сияния (в эту минуту сияние переходит с востока на своё место), день
const lights = (day, z) => {
  const own = { ...day, uShade: 1 }
  return [
    { ...own, uSunC: [0.02, 0.03, 0.05], uSkyC: [0.10, 0.145, 0.25], uLowC: [0.045, 0.055, 0.085], uHazeA: [0.115, 0.155, 0.245], uHazeB: [0.115, 0.155, 0.245], uHaze: [2.6, 2.6, 0.995], uMist: [z, 16, 0.20], sky: fog(day.sky, [0.115, 0.155, 0.245], 0.985) },
    { ...own, uSunC: [0.05, 0.05, 0.07], uSkyC: [0.15, 0.195, 0.31], uLowC: [0.07, 0.08, 0.11], uHazeA: [0.225, 0.255, 0.36], uHazeB: [0.225, 0.255, 0.36], uHaze: [4.4, 5.5, 0.985], uMist: [z, 13, 0.12], sky: fog(day.sky, [0.225, 0.255, 0.36], 0.94) },
    { ...own, uSunC: [0.16, 0.12, 0.11], uSkyC: [0.23, 0.27, 0.40], uLowC: [0.11, 0.11, 0.13], uHazeA: [0.42, 0.40, 0.50], uHazeB: [0.42, 0.40, 0.50], uHaze: [7, 15, 0.97], uMist: [z, 8, 0.055], sky: fog(day.sky, [0.46, 0.42, 0.50], 0.70) },
    { ...own, uSunC: [1.7, 1.02, 0.55], uSkyC: [0.32, 0.38, 0.62], uLowC: [0.20, 0.17, 0.14], uHazeA: [0.78, 0.64, 0.60], uHazeB: [1.0, 0.74, 0.54], uHaze: [10, 52, 0.94], uMist: [z, 5, 0.018], uShade: 0.7, sky: tint(day.sky, [1.05, 0.88, 0.80], { shine: 1.2, even: 0.2 }) },
    { ...day, uSunC: day.uSunC.map((x, i) => x * [0.92, 0.84, 0.74][i]), uHaze: [22, 190, 0.94], uMist: [z, 4, 0.003], sky: even(day.sky) },
    day
  ]
}
const TURNS = [[3.5, 7.5], [7, 12], [11.5, 17.5], [18, 26], [27, 35]]      // когда один свет сменяется другим, секунды рассвета
const EAST = V(Math.sin(0.95), 0.10, -Math.cos(0.95)).normalize()

export class Nachalo {
  constructor (app) {
    this.app = app; this.on = true; this.phase = 'ждём'; this.t = 0; this.owed = []; this.hidden = []; app.rig.lock = true; PAGE.uFocus.value.set(0, 1, 0, 0); this.ink = app.page.ink; document.body.classList.add('tma')
    const curve = points => new T.CatmullRomCurve3(points.map(q => app.page.spot(q)), false, 'centripetal'); this.path = curve(PATH); this.gaze = curve(GAZE); this.long = this.path.getLength()
    const day = this.day = app.nebo.bright(); this.moods = lights(day, this.path.points[0].y - 0.6); this.stand(0); for (const q of WORDS) q.done = false
  }
  /** записи начала везём, пока зритель читает «Начать»: тогда темнота сразу звучит */
  fetch () { for (const f of ['f-nachalo', ...CUES.map(q => q[1]), 'n-vedra']) fetch(`zvuk/sounds/${f}.mp3`).then(r => r.arrayBuffer()).catch(() => {}) }

  go () {
    if (this.phase !== 'ждём') return; this.phase = 'тьма'; this.t = 0; this.i = 0; const { classList } = document.body; classList.add('went', 'page'); this.app.zvuk?.scene('nachalo', { solo: true }); hand(); this.lay()
    const all = DARK + WORDS.reduce((s, q) => s + long(q), 0); this.cues = [...CUES, [all - STEPS, 'n-vedra']]; this.clock = 0
  }
  lay () { const tall = innerWidth < innerHeight; this.ink.lay(WORDS.map(q => q.say), tall ? [0.08, 0.24, 0.84, 0.56] : [0.27, 0.27, 0.46, 0.56], { size: 54, soft: 0.05, old: 0.35 }) }
  voice (name, left = 5) { const { zvuk } = this.app; if (zvuk?.on && zvuk.once(name) === false && left > 0) this.owed.push([name, 0.4, left - 0.4]) }

  /** s: сколько метров прошли, взгляд идёт по своей кривой той же долей пути. down: на сколько метров он опущен */
  stand (s, down = 0) {
    const { camera, rig } = this.app; const u = clamp(s / this.long); const p = this.path.getPointAt(u); const at = this.at = this.gaze.getPointAt(u); at.y -= down; camera.position.copy(p); camera.up.set(0, 1, 0); this.app.lens(40 - 6 * smooth(0.72, 1, u)); camera.lookAt(at); camera.updateMatrixWorld(); rig.pos.copy(p)
  }
  gone (t) { return t < DAWN ? CREEP * t : slide(CREEP * DAWN, CREEP, this.long, 0, WALK, t - DAWN) }

  /** темно, ничего не видно: ставим вёдра и ту, что их принесла, и отводим с дороги прохожих, которые попались бы у самой камеры */
  set () {
    const { app } = this; const { page, story, folk } = app; page.tidy(); for (const [name, x, y, deg] of PAILS) page.thing(name, x, y, deg, { up: 0.03, size: 1.15 }); story.place(story.men[SHE.no], SHE.no, SHE.at, SHE.az, 'stoit')
    U.uEve.value = 1; U.uDawn.value.copy(EAST); this.mood(0); const t0 = U.uTime.value; const p = V(0, 0, 0)
    // портрет барина (people.js, PORTRAIT) тем временем носят на другом конце улицы
    const near = (m, step) => { let d = 1e9; for (let t = 0; t < DAWN + WALK; t += step) { folk.where(m, t0 + t); this.path.getPointAt(clamp(this.gone(t) / this.long), p); d = Math.min(d, Math.hypot(m.at.x - p.x, m.at.z - p.z)) } return d }
    const four = (folk?.men || []).filter(m => m.tale && m.way && m.act === m.head.acts.nesut); if (four.length) { let best = [-1, 0]; for (let k = 0; k < folk.tale.turn; k += 10) { folk.tale.late = k; const d = near(four[0], 5); if (d > best[0]) best = [d, k] } folk.tale.late = best[1] }
    for (const m of folk?.men || []) { if (m.way && !m.led && !m.gone && !m.tale && near(m, 0.5) < NEAR) { m.gone = true; this.hidden.push(m) } }
    app.zvuk?.scene(null, { sec: 12 })
  }
  mood (t) {
    let m = this.moods[0]; TURNS.forEach(([a, b], i) => { if (t > a) m = blend(this.moods[i], this.moods[i + 1], smooth(a, b, t)) }); if (t > TURNS[3][1]) U.uDawn.value.copy(U.uSun.value); this.app.nebo.wear(m)
  }

  move (dt) {
    dt = Math.min(dt, 0.1); if (this.phase === 'ждём') return; this.t += dt; const f = PAGE.uFocus.value
    if (this.phase === 'тьма' || this.phase === 'слова') {
      this.clock += dt; while (this.cues.length && this.cues[0][0] <= this.clock) this.voice(this.cues.shift()[1]); for (const [name, wait, left] of this.owed.splice(0)) if (wait - dt > 0) this.owed.push([name, wait - dt, left]); else this.voice(name, left)
    }
    if (this.phase === 'тьма') { if (this.t > (this.app.zvuk?.on ? DARK : HUSH)) this.turn('слова') } else if (this.phase === 'слова') this.write()
    else if (this.phase === 'свет') {
      const { t } = this; f.w = smooth(0, 5.5, t); this.ink.show(WORDS.length, 1 - smooth(0.2, 2.6, t)); const far = smooth(DAWN + 6, DAWN + WALK - 4, t); f.x = 6 + 8 * far; f.y = 24 + 50 * far; f.z = 1.5 * (1 - far); this.mood(t); this.stand(this.gone(t), 2.9 * (1 - smooth(5, 14.5, t))); if (t >= DAWN + WALK) this.end()
    } else if (this.phase === 'мимо') {
      // «Пропустить»: гаснет, и камера уже у сходки
      const { t } = this; if (t < 0.6) { f.w = this.was * (1 - t / 0.6); this.ink.show(this.seen, 1 - t / 0.6); return } if (!this.there) { this.there = true; this.ink.show(0, 0); this.mood(99); this.stand(this.long); f.z = 0; this.app.zvuk?.scene(null, { sec: 3 }) } f.w = smooth(0.6, 1.8, t); if (t > 1.8) this.end()
    }
  }
  turn (phase) { this.phase = phase; this.t = 0 }
  write () {
    const q = WORDS[this.i]; const f = clamp((this.t - q.lag) / pen(q)); if (f > 0 && !q.done) { q.done = true; document.querySelector('#told').textContent = q.say } this.seen = this.i + f; if (this.seen > 0) this.ink.show(this.seen); if (this.t < long(q)) return
    this.i++; this.t = 0; if (this.i >= WORDS.length) { this.set(); this.turn('свет') }
  }
  /** зритель торопит: строка дописывается разом, следующая начинается сразу */
  hurry () { if (this.phase === 'тьма') this.t = 99; if (this.phase !== 'слова') return; const q = WORDS[this.i]; this.t = this.t < q.lag + pen(q) ? q.lag + pen(q) : long(q) }
  skip () { if (this.phase === 'ждём' || this.phase === 'мимо') return; if (this.phase === 'свет' && this.t > DAWN) { this.end(); return } this.was = PAGE.uFocus.value.w; this.seen ||= 0; this.turn('мимо') }

  end () {
    const { app } = this; this.on = false; this.phase = 'всё'; this.ink.gone(); PAGE.uFocus.value.set(0, 1, 0, 1); this.mood(99); U.uEve.value = 0; U.uDawn.value.copy(U.uSun.value); look(app.year).air.eve.forEach((c, i) => U.uSkyE.value[i].set(...c)); app.view.heaven(); app.rig.lock = false; app.lens(40); app.rig.put(app.rig.pos.clone(), this.at.clone())
    document.body.classList.remove('tma', 'went', 'page'); app.signed?.(); app.zvuk?.scene(null); setTimeout(() => { for (const m of this.hidden) m.gone = false }, 5000); app.story.begin(false, true)
  }
}

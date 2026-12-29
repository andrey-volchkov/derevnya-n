// Начало фильма: чёрный экран и звуки перед рассветом, несколько строк пером, потом дальний план: над деревней в тумане встаёт солнце, камера медленно подплывает. Дальше склейка, и мы уже на улице, на уровне глаз, идём до сходки. Просил Андрей 24 декабря 2026.
// Темнота сделана в самой картине (PAGE.uFocus.w, её яркость), поверх экрана ничего не лежит. Туман и свет те же, что у живых страниц: nebo.wear.
//   app.start = new Nachalo(app)        // деревня собрана, на чёрном «Деревня N» и «Начать»
//   app.start.go()                      // нажали «Начать»
//   app.start.hurry(); app.start.skip() // следующая строка; «Пропустить»: сразу к вопросу года
import { T, U, V, clamp, programs, smooth } from './core.js'
import { hand } from './chernila.js'
import { blend } from './stranica.js'
import { slide } from './nebo.js'
import { look } from './years.js'
import { Solnce } from './solnce.js'
import { Nochnoe } from './nochnoe.js'
import { PAGE } from './village.js'

const DARK = 8; const HUSH = 3.2                  // сколько секунд темнота до первой строки, со звуком и без него
const PEN = 0.030                                 // секунд на букву
const DAWN = 21; const WALK = 29; const ENTER = 1.3      // рассвет издалека, прогулка по улице; с какой скоростью камера уже идёт в минуту склейки, м/с
const SONG = 31                                   // песня зрителя вступает с рассветом, через столько секунд отступает под звуки улицы и сама кончается уже у сходки
const NEAR = 12                                  // ближе скольких метров к пути камеры прохожих нет: вблизи ни лица, ни шаг показывать нельзя
// lag: пауза перед строкой, stay: сколько она стоит, пока не началась следующая
const WORDS = [
  { say: 'Курская губерния, май 1800 года.', lag: 0, stay: 1.1 },
  { say: 'От Фатежа сюда полдня езды, а после дождя и весь день, и колёса потом отмывать в пруду.', lag: 0.3, stay: 1.5 },
  { say: 'Проезжий спросит, как называется, кивнёт и через версту забудет. Таких деревень по этой дороге не одна сотня.', lag: 0.3, stay: 1.9 },
  { say: 'А мы в этой останемся. Проживём с ней сто пятьдесят лет, до самого 1950 года.', lag: 0.6, stay: 2.6 }
]
const pen = q => q.say.length * PEN; const long = q => q.lag + pen(q) + q.stay
const CUES = [[2, 'n-petuh'], [5.5, 'n-dver'], [10.5, 'n-zov']]; const COCK = 9.2      // петух кричит ещё раз, когда показывается солнце
// рассвет: камера за прудом, смотрит через воду и туман на крыши, за которыми встаёт солнце, и медленно подплывает. [x, y, метров над землёй]
const FAR = [[[-78, -124, 21], [-66, -108, 14]], [[14, -8, 3], [14, -6, 5]]]
// где идёт камера и куда смотрит
const PATH = [[7.2, -36, 1.9], [7.4, -29, 1.8], [8.3, -20, 1.7], [9.6, -10, 1.65], [10.8, 0, 1.7], [11.4, 7, 1.9], [10.4, 13, 2.3]]
const GAZE = [[10.6, -24, 2.0], [10.0, -18, 1.9], [9.6, -11, 1.8], [10.4, -3, 1.8], [12, 6, 2.0], [9, 17, 2.4], [-2, 25, 2.2], [-9.2, 27.5, 1.3]]

// небо рассвета, краски в том же порядке, что в years.js: ещё ночь, розовеет, солнце показалось
const NIGHT = [[0.05, 0.075, 0.15], [0.20, 0.14, 0.19], [0.035, 0.06, 0.135], [0.09, 0.09, 0.17], [0.012, 0.024, 0.075], [0.06, 0.03, 0.03], [0.030, 0.045, 0.10], [0.05, 0.065, 0.13], [0.11, 0.09, 0.14], [0.04, 0.06, 0.12], [0.10, 0.08, 0.13], [0.02, 0.032, 0.085], [0.035, 0.05, 0.11], [0.05, 0.06, 0.12]]
const ROSE = [[0.17, 0.17, 0.29], [0.78, 0.33, 0.22], [0.11, 0.15, 0.28], [0.36, 0.22, 0.28], [0.035, 0.065, 0.165], [0.42, 0.14, 0.07], [0.11, 0.11, 0.22], [0.20, 0.17, 0.28], [0.72, 0.28, 0.23], [0.17, 0.17, 0.29], [0.68, 0.28, 0.24], [0.06, 0.08, 0.18], [0.15, 0.14, 0.25], [0.38, 0.21, 0.26]]
const GOLD = [[0.34, 0.31, 0.40], [1.12, 0.56, 0.27], [0.24, 0.31, 0.46], [0.66, 0.44, 0.38], [0.07, 0.15, 0.32], [0.9, 0.40, 0.14], [0.25, 0.23, 0.36], [0.54, 0.40, 0.42], [1.25, 0.62, 0.34], [0.44, 0.37, 0.44], [1.0, 0.54, 0.36], [0.15, 0.19, 0.35], [0.46, 0.37, 0.42], [0.84, 0.52, 0.42]]
// свет: синяя мгла и туман в низинах, розовеет, первые лучи, утро. z: высота, на которой лежит туман
const lights = (day, z) => [
  { ...day, uSunC: [0.01, 0.012, 0.02], uSkyC: [0.045, 0.068, 0.145], uLowC: [0.018, 0.026, 0.050], uHazeA: [0.050, 0.075, 0.150], uHazeB: [0.090, 0.095, 0.165], uHaze: [60, 260, 0.90], uShade: 1, uMist: [z, 2.2, 0.075], sky: NIGHT },
  { ...day, uSunC: [0.10, 0.05, 0.04], uSkyC: [0.12, 0.15, 0.26], uLowC: [0.045, 0.052, 0.085], uHazeA: [0.16, 0.17, 0.29], uHazeB: [0.42, 0.24, 0.25], uHaze: [60, 280, 0.90], uShade: 1, uMist: [z, 2.2, 0.075], sky: ROSE },
  { ...day, uSunC: [2.3, 0.95, 0.34], uSkyC: [0.18, 0.23, 0.39], uLowC: [0.09, 0.085, 0.10], uHazeA: [0.33, 0.32, 0.42], uHazeB: [0.86, 0.48, 0.28], uHaze: [60, 300, 0.88], uShade: 1, uMist: [z, 2.0, 0.055], sky: GOLD },
  { ...day, uSunC: day.uSunC.map((x, i) => x * [0.95, 0.80, 0.62][i]), uHazeA: [0.50, 0.50, 0.56], uHazeB: [1.05, 0.74, 0.46], uHaze: [60, 330, 0.88], uMist: [z, 1.8, 0.022], sky: GOLD.map((c, i) => c.map((x, j) => x * 0.55 + day.sky[i][j] * 0.45)) },
  day
]
const TURNS = [[2, 8.5], [8, 14], [13, 20]]       // когда один свет сменяется другим, секунды рассвета
const RISE = [7.6, 21]; const ORB = [-1.6, 5.2]   // когда встаёт солнце и от какой до какой высоты, градусы

export class Nachalo {
  constructor (app) {
    this.app = app; this.on = true; this.phase = 'ждём'; this.t = 0; this.owed = []; this.hidden = []; app.rig.lock = true; PAGE.uFocus.value.set(0, 1, 0, 0); this.ink = app.page.ink; document.body.classList.add('tma')
    const curve = points => new T.CatmullRomCurve3(points.map(q => app.page.spot(q)), false, 'centripetal'); this.path = curve(PATH); this.gaze = curve(GAZE); this.long = this.path.getLength(); this.far = FAR.map(l => l.map(q => app.page.spot(q)))
    const day = this.day = app.nebo.bright(); this.moods = lights(day, 0.4); this.az = look(app.year).sun[0]; this.sun = new Solnce(app.scene); this.night = new Nochnoe(app); programs(app.renderer, [this.sun.mesh, ...this.night.meshes, ...this.night.fire.meshes], app.scene, app.camera); this.stand(0); for (const q of WORDS) q.done = false
  }
  /** записи начала везём, пока зритель читает «Начать»: тогда темнота сразу звучит */
  fetch () { for (const f of ['f-nachalo', ...CUES.map(q => q[1])]) fetch(`zvuk/sounds/${f}.mp3`).then(r => r.arrayBuffer()).catch(() => {}) }

  go () {
    if (this.phase !== 'ждём') return; this.phase = 'тьма'; this.t = 0; this.i = 0; const { classList } = document.body; classList.add('went', 'page'); this.app.zvuk?.scene('nachalo', { solo: true }); hand(); this.lay()
    this.cues = [...CUES]; this.clock = 0
  }
  lay () { const tall = innerWidth < innerHeight; this.ink.lay(WORDS.map(q => q.say), tall ? [0.08, 0.24, 0.84, 0.56] : [0.27, 0.27, 0.46, 0.56], { size: 54, soft: 0.05, old: 0.35 }) }
  voice (name, left = 5) { const { zvuk } = this.app; if (zvuk?.on && zvuk.once(name) === false && left > 0) this.owed.push([name, 0.4, left - 0.4]) }

  /** s: сколько метров прошли, взгляд идёт по своей кривой той же долей пути */
  stand (s) { const u = clamp(s / this.long); this.see(this.path.getPointAt(u), this.gaze.getPointAt(u), 40 - 6 * smooth(0.72, 1, u)) }
  see (p, at, lens) { const { camera, rig } = this.app; this.at = at; camera.position.copy(p); camera.up.set(0, 1, 0); this.app.lens(lens); camera.lookAt(at); camera.updateMatrixWorld(); rig.pos.copy(p) }
  gone (t) { return slide(0, ENTER, this.long, 0, WALK, t) }
  /** секунда рассвета: свет, солнце и камера вдали */
  dawn (t) {
    this.mood(t); this.night?.step(t); const u = (t - RISE[0]) / (RISE[1] - RISE[0]); const el = ORB[0] + (ORB[1] - ORB[0]) * (u < 0 ? 0 : 1.25 * u - 0.25 * u * u); U.uDawn.value.copy(this.sun.set(this.az, el, smooth(-0.02, 0.10, u), smooth(0.15, 1, u))); const k = t / DAWN; const [p, at] = this.far; this.see(p[0].clone().lerp(p[1], k), at[0].clone().lerp(at[1], k), 40)
  }
  /** солнце на своём месте, как весь день */
  noon () { this.sun?.gone(); this.sun = null; this.night?.gone(); this.night = null; U.uDawn.value.copy(U.uSun.value) }

  /** темно, ничего не видно: отводим с дороги прохожих, которые попались бы у самой камеры */
  set () {
    const { app } = this; const { page, folk } = app; page.tidy(); U.uEve.value = 1; this.dawn(0); const t0 = U.uTime.value + DAWN; const p = V(0, 0, 0)
    // портрет барина (people.js, PORTRAIT) тем временем носят на другом конце улицы
    const near = (m, step) => { let d = 1e9; for (let t = 0; t < WALK; t += step) { folk.where(m, t0 + t); this.path.getPointAt(clamp(this.gone(t) / this.long), p); d = Math.min(d, Math.hypot(m.at.x - p.x, m.at.z - p.z)) } return d }
    const four = (folk?.men || []).filter(m => m.tale && m.way && m.act === m.head.acts.nesut); if (four.length) { let best = [-1, 0]; for (let k = 0; k < folk.tale.turn; k += 10) { folk.tale.late = k; const d = near(four[0], 5); if (d > best[0]) best = [d, k] } folk.tale.late = best[1] }
    for (const m of folk?.men || []) { if (!m.led && !m.gone && !m.tale && near(m, m.way ? 0.5 : 2) < NEAR) { m.gone = true; this.hidden.push(m) } }
    app.zvuk?.scene(null, { sec: 12 })
  }
  mood (t) {
    let m = this.moods[0]; TURNS.forEach(([a, b], i) => { if (t > a) m = blend(this.moods[i], this.moods[i + 1], smooth(a, b, t)) }); this.app.nebo.wear(m)
  }

  move (dt) {
    dt = Math.min(dt, 0.1); if (this.phase === 'ждём') return; this.t += dt; const f = PAGE.uFocus.value
    if (this.phase === 'тьма' || this.phase === 'слова') {
      this.clock += dt; while (this.cues.length && this.cues[0][0] <= this.clock) this.voice(this.cues.shift()[1]); for (const [name, wait, left] of this.owed.splice(0)) if (wait - dt > 0) this.owed.push([name, wait - dt, left]); else this.voice(name, left)
    }
    if (this.phase === 'тьма') { if (this.t > (this.app.zvuk?.on ? DARK : HUSH)) this.turn('слова') } else if (this.phase === 'слова') this.write()
    else if (this.phase === 'заря') {
      const { t } = this; f.w = smooth(0, 4, t); this.ink.show(WORDS.length, 1 - smooth(0.2, 2.2, t)); this.dawn(t); if (t > COCK && !this.crowed) { this.crowed = true; this.voice('n-petuh') } if (t >= DAWN) { this.ink.show(0, 0); this.noon(); this.turn('свет'); this.walk(0) }
    } else if (this.phase === 'свет') { this.walk(this.t); if (this.t >= WALK) this.end()
    } else if (this.phase === 'мимо') {
      // «Пропустить»: гаснет, и камера уже у сходки
      const { t } = this; if (t < 0.6) { f.w = this.was * (1 - t / 0.6); this.ink.show(this.seen, 1 - t / 0.6); return } if (!this.there) { this.there = true; this.ink.show(0, 0); this.noon(); this.app.nebo.wear(this.day); this.stand(this.long); f.z = 0; this.app.zvuk?.scene(null, { sec: 3 }) } f.w = smooth(0.6, 1.8, t); if (t > 1.8) this.end()
    }
  }
  /** улица: утро понемногу становится днём */
  walk (t) { if (t > SONG - DAWN && !this.low) { this.low = true; this.app.chant?.('down') } const f = PAGE.uFocus.value; const far = smooth(4, WALK - 4, t); f.set(8 + 6 * far, 34 + 40 * far, 0.8 * (1 - far), 1); this.app.nebo.wear(blend(this.moods[3], this.day, smooth(0, 14, t))); this.stand(this.gone(t)) }
  turn (phase) { this.phase = phase; this.t = 0 }
  write () {
    const q = WORDS[this.i]; const f = clamp((this.t - q.lag) / pen(q)); this.app.page.pen(f > 0 && f < 1); if (f > 0 && !q.done) { q.done = true; document.querySelector('#told').textContent = q.say } this.seen = this.i + f; if (this.seen > 0) this.ink.show(this.seen); if (this.t < long(q)) return
    this.i++; this.t = 0; if (this.i >= WORDS.length) { this.set(); this.turn('заря'); this.app.chant?.('in') }
  }
  /** зритель торопит: строка дописывается разом, следующая начинается сразу */
  hurry () { if (this.phase === 'тьма') this.t = 99; if (this.phase !== 'слова') return; const q = WORDS[this.i]; this.t = this.t < q.lag + pen(q) ? q.lag + pen(q) : long(q) }
  skip () { if (this.phase === 'ждём' || this.phase === 'мимо') return; this.app.chant?.('out'); if (this.phase === 'свет') { this.end(); return } this.app.page.pen(false); this.was = PAGE.uFocus.value.w; this.seen ||= 0; this.turn('мимо') }

  end () {
    const { app } = this; this.on = false; this.phase = 'всё'; this.ink.gone(); PAGE.uFocus.value.set(0, 1, 0, 1); this.noon(); app.nebo.wear(this.day); U.uEve.value = 0; look(app.year).air.eve.forEach((c, i) => U.uSkyE.value[i].set(...c)); app.view.heaven(); app.rig.lock = false; app.lens(40); app.rig.put(app.rig.pos.clone(), this.at.clone())
    document.body.classList.remove('tma', 'went', 'page'); app.signed?.(); app.zvuk?.scene(null); setTimeout(() => { for (const m of this.hidden) m.gone = false }, 5000); app.story.begin(false, true)
  }
}

// Выбор: общий жест для любого года. Туча закрывает деревню, солнце освещает несколько мест. У каждого места его слово. Навёл или коснулся: слово стало крупнее, под ним строка. Нажал и держишь: слово закрашивается охрой, закрасилось целиком, и ответ принят.
// Отпустил раньше, повёл мышью или коснулся вторым пальцем: ничего не случилось, случайно выбрать нельзя. С клавиатуры: Tab между местами, держать Enter или пробел.
//
//   const { key, own } = await app.choice.ask({
//     line: 'Последний сноп. Кому его нести?',                                   // одна строка внизу
//     places: [{ key: 'barin', words: ['Барину', 'Он вынесет водки'], at: [-60, 188], r: 27, up: 9 }, ...],   // от двух до четырёх: место на карте, радиус пятна, на какой высоте середина
//     from: [[x, y, z], [x, y, z]],                                               // откуда видны все места: где камера и куда смотрит
//                                                                                 // строк под словом бывает две: что получат и чем заплатят
//     glow: true,                                                                 // не обязательно: место под рукой заметно светлеет, остальные гаснут
//     byDefault: 'barin', minute: 60,                                             // что случится, если зритель так и не выбрал, и через сколько секунд
//     aim: key => {}, hold: (f, key) => {}                                        // не обязательно: на что навели (null: ни на что), насколько додержали, от 0 до 1
//   })                                                                            // own: false, если решили без зрителя
//   app.choice.close()                                                            // туча уходит, слова гаснут
//
// Что происходит после ответа, решает сам год: вопросы по годам в questions.js.
import { T, U, clamp } from './core.js'
import { coat, paint } from './kraska.js'

const $ = s => document.querySelector(s); const HOLD = 1.25; const MOST = 4; const SLIP = { mouse: 14, touch: 24, pen: 20 }      // сколько держать, секунд; сколько мест; на сколько точек может дрогнуть рука
const STEEP = 58 * Math.PI / 180                     // лучи падают круче самого солнца: низкое легло бы на всю деревню разом
const v = new T.Vector3(); const near = (k, to, dt, rate) => k + (to - k) * (1 - Math.exp(-dt * rate))

export class Choice {
  constructor (app) {
    this.app = app; this.canvas = $('#view'); this.box = $('#ask'); this.list = []; this.on = false; this.over = null; this.held = null; this.fill = 0; this.gloom = { k: 0, to: 0 }; this.beam = { k: 0, to: 0 }; this.lamps = Array.from({ length: MOST + 1 }, () => ({ k: 0, to: 0, r: 1 })); this.quiet = 1
    this.renew()
    addEventListener('pointerdown', e => this.down(e), true); addEventListener('pointermove', e => this.move(e), true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (this.held?.id === e.pointerId) this.drop() }, true); addEventListener('blur', () => this.drop()); this.canvas.addEventListener('pointerleave', () => { if (!this.held) this.over = null })
    $('#askBack').onclick = () => { this.look(); this.canvas.focus() }
  }

  /** деревня другого года: солнце стоит иначе, прежний вопрос забыт */
  renew () { this.clear(); this.words = false; this.list = []; $('#places').replaceChildren(); const s = U.uSun.value; const l = Math.hypot(s.x, s.z); U.uRay.value.set(s.x / l * Math.cos(STEEP), Math.sin(STEEP), s.z / l * Math.cos(STEEP)) }

  ground (x, y) { return Math.max(this.app.land.height(x, -y), this.app.land.water) }
  lamp (i, [x, y], r) { U.uAsk.value[i].set(x, -y, r, 0); this.lamps[i].r = r; if (i < MOST) U.uAskY.value.setComponent(i, this.ground(x, y)) }
  /** туча: 0 обычный вечер, 1 всё в тени */
  cloud (to) { this.gloom.to = to }
  /** слабый свет на тех, кто ждёт ответа: он не место для выбора, лучей у него нет */
  wait (at, r, k = 0.62) { if (at) { const a = U.uAsk.value[MOST]; a.x = at[0]; a.y = -at[1]; a.z = r; this.lamps[MOST].r = r } this.lamps[MOST].to = at ? k : 0 }
  look () { this.app.rig.fly(...this.o.from, { calm: this.app.calm }) }

  ask (o) {
    this.close(true); this.o = o; this.on = true; this.fill = 0; this.clock = 0; this.left = o.minute ?? 60; this.lost = 0; this.short = false; this.over = null; this.gloom.to = 1; this.beam.to = 1
    const box = $('#places'); box.replaceChildren(); this.list = o.places.map((p, i) => {
      const b = document.createElement('button'); b.type = 'button'; const [head, ...rest] = [p.words].flat(); b.append(coat(document.createElement('b'), head), ...rest.map(t => { const q = document.createElement('span'); q.textContent = t; return q })); b.setAttribute('aria-label', `${[head, ...rest].join('. ')}. Держи Enter, чтобы выбрать.`)
      const q = { ...p, i, el: b, word: b.firstChild, x: 0, y: 0, px: 1, seen: false }; b.onfocus = () => { if (b.matches(':focus-visible')) this.over = q }; b.onblur = () => { if (this.held?.id === 'клавиша') this.drop(); if (this.over === q) this.over = null }
      b.onkeydown = e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (!e.repeat && this.on) { this.over = q; this.held = { q, id: 'клавиша' } } }; b.onkeyup = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (this.held?.id === 'клавиша') this.drop() } }
      box.append(b); this.lamp(i, p.at, p.r); return q
    })
    this.say(o.line); this.box.classList.add('on'); return new Promise(done => { this.done = done })
  }
  say (text) { const l = $('#line'); if (l.textContent === text) return; l.textContent = text; l.classList.remove('new'); void l.offsetWidth; l.classList.add('new') }
  hint (text) { const h = $('#askHint'); if (h.textContent !== text) h.textContent = text }

  // ---------------------------------------------------------------- рука зрителя
  hit (x, y) { let best = null; let d = 1; for (const q of this.list) { if (!q.seen) continue; const k = Math.hypot(x - q.x, y - q.y) / q.px; if (k < d) { d = k; best = q } } return best }
  down (e) {
    if (!this.on || e.target !== this.canvas || this.pass) return; if (this.held) { this.drop(); return } if (e.button || e.shiftKey) return; const q = this.hit(e.clientX, e.clientY); this.over = q; if (!q) return
    e.stopPropagation(); e.preventDefault(); this.held = { q, id: e.pointerId, x: e.clientX, y: e.clientY }; try { this.canvas.setPointerCapture(e.pointerId) } catch {}
  }
  move (e) {
    if (!this.on) return; const h = this.held
    if (h) { if (h.id !== e.pointerId || Math.hypot(e.clientX - h.x, e.clientY - h.y) < (SLIP[e.pointerType] || 14)) return; this.held = null; this.over = null; this.pass = true; this.canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: e.pointerId, pointerType: e.pointerType, clientX: e.clientX, clientY: e.clientY, bubbles: true })); this.pass = false; return }      // повёл: значит, хотел осмотреться, отдаём движение камере
    if (e.pointerType === 'touch') return; this.over = e.target === this.canvas && !this.canvas.classList.contains('held') ? this.hit(e.clientX, e.clientY) : null
  }
  drop () { if (!this.held) return; this.held = null; if (this.on && this.fill < 1) this.short = true }

  // ---------------------------------------------------------------- каждый кадр
  place (q) {
    const { camera } = this.app; const [x, y] = q.at; v.set(x, this.ground(x, y) + (q.up || 3), -y); const d = v.distanceTo(camera.position); v.project(camera); const W = innerWidth; const H = innerHeight; q.x = (v.x * 0.5 + 0.5) * W; q.y = (0.5 - v.y * 0.5) * H; q.px = clamp(q.r / (d * Math.tan(camera.fov * Math.PI / 360)) * H / 2 * 0.95, 46, H * 0.45); q.seen = v.z < 1 && q.x > -q.px * 0.4 && q.x < W + q.px * 0.4 && q.y > -q.px * 0.4 && q.y < H + q.px * 0.4
    // слова над местом, а если сверху тесно, то под ним; за край экрана не уходят
    const w = q.el.offsetWidth / 2 + 12; const h = q.el.offsetHeight; const lift = Math.min(q.px * 0.62, 90); const x1 = clamp(q.x, w, W - w); const least = x1 - w < this.free.x ? this.free.y : 16; let top = q.y - lift - h; if (top < least) top = q.y + lift
    // на узком экране соседние слова не ложатся друг на друга: чьё место дальше, те и выше
    for (const p of this.list) { if (p === q) break; if (p.seen && Math.abs(p.box.x - x1) < p.box.w + w - 24 && top < p.box.low && top + h > p.box.top) top = q.y > p.y ? p.box.low : p.box.top - h }
    top = clamp(top, least, Math.max(least, this.free.low - h)); q.box = { x: x1, w, top, low: top + h }; q.el.style.transform = `translate(${x1.toFixed(1)}px, ${top.toFixed(1)}px) translateX(-50%)`
  }
  /** где кончается угол с годом и где начинается строка внизу: слова у мест туда не заходят */
  room () { const a = $('#name').getBoundingClientRect(); const b = $('#line').getBoundingClientRect(); const y = $('#year').getBoundingClientRect(); this.free = { x: Math.max(a.right, y.right) + 14, y: Math.max(a.bottom, y.bottom) + 8, low: b.top - 8 } }
  step (dt) {
    const o = this.o; const aim = this.on ? this.over : null
    if (this.on) {
      this.room(); this.clock += dt; for (const q of this.list) this.place(q); if (aim !== this.aimed) { this.aimed = aim; o.aim?.(aim ? aim.key : null) } const was = this.fill; if (this.held) { this.last = this.held.q; this.fill = Math.min(1, this.fill + dt / HOLD) } else this.fill = Math.max(0, this.fill - dt / 0.45); if (this.fill !== was) o.hold?.(this.fill, this.last.key)
      this.canvas.style.cursor = aim ? 'pointer' : ''; if (aim) { this.left = Math.max(this.left, 12); this.known = true } else this.left -= dt
      const lost = this.list.some(q => !q.seen) && !this.app.rig.glide; this.lost = lost ? this.lost + dt : 0; $('#askBack').hidden = this.lost < 1.2; const finger = matchMedia('(hover: none)').matches
      this.hint(this.held ? '' : this.short ? 'Держи, пока слово не закрасится целиком.' : this.clock > 6 ? finger ? 'Коснись светлого места и держи.' : 'Наведи на светлое место, нажми и держи.' : ''); if (this.fill >= 1) this.take(this.last, true); else if (this.left <= 0) this.take(this.list.find(q => q.key === o.byDefault) || this.list[0], false)
    } else if (this.chosen) this.place(this.chosen)
    const pick = this.chosen; this.list.forEach((q, i) => {
      const mine = pick ? pick === q : aim === q; const hold = this.fill > 0 && this.last === q ? this.fill : 0; const L = this.lamps[i]; if (this.o) L.to = pick ? (mine ? 1 : 0) : this.clock < 0.25 + i * 0.55 ? 0 : mine ? 1 : (aim ? 0.62 * (1 - this.fill * 0.9) : 0.86) * (this.o.glow ? 0.62 : 1); U.uAsk.value[i].z = L.r * (1 + 0.16 * hold + (this.o?.glow && mine ? 0.14 : 0))
      q.el.classList.toggle('near', this.on ? mine : !!this.words && mine); q.el.classList.toggle('lit', this.on && L.to > 0); paint(q.word, pick === q ? 1 : hold)
    })
    this.lamps.forEach((L, i) => { L.k = near(L.k, L.to, dt, 4.2); U.uAsk.value[i].w = L.k < 0.004 ? 0 : L.k }); this.gloom.k = near(this.gloom.k, this.gloom.to, dt, this.gloom.to ? 1.5 : 0.9); this.beam.k = near(this.beam.k, this.beam.to, dt, 2.2); U.uGloom.value = this.gloom.k < 0.004 ? 0 : this.gloom.k; U.uBeam.value = this.beam.k < 0.004 ? 0 : this.beam.k
    const z = this.app.zvuk; const quiet = this.on && this.held ? 0.35 : 1; if (z?.on && z.out && quiet !== this.quiet) { this.quiet = quiet; z.fade(z.volume * quiet, quiet < 1 ? 0.5 : 0.9) }      // пока держишь, мир замирает
  }
  take (q, own) { this.on = false; this.held = null; this.over = this.aimed = null; this.chosen = q; this.words = own; this.canvas.style.cursor = ''; this.hint(''); $('#askBack').hidden = true; this.box.classList.remove('on'); if (q.el.contains(document.activeElement)) this.canvas.focus(); this.app.chose?.(q.key); this.done({ key: q.key, own }) }
  /** всё сразу: ни тучи, ни света, без перехода */
  clear () { this.close(); for (const L of [...this.lamps, this.gloom, this.beam]) L.k = L.to = 0; U.uGloom.value = U.uBeam.value = 0; for (const a of U.uAsk.value) a.w = 0 }
  /** слова у места больше не нужны, свет остаётся */
  hush () { this.words = false }
  /** вечер снова обычный. again: сразу будет новый вопрос */
  close (again = false) { this.on = false; this.held = this.over = this.aimed = this.chosen = null; this.words = false; this.fill = 0; this.o = null; this.canvas.style.cursor = ''; this.hint(''); $('#askBack').hidden = true; this.box.classList.remove('on'); this.lamps.forEach((L, i) => { if (i < MOST || !again) L.to = 0 }); for (const q of this.list) q.el.classList.remove('near', 'lit'); if (!again) this.gloom.to = this.beam.to = 0 }
}

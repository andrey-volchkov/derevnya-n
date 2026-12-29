// Живая страница: что случилось после ответа. Застывшая картина в самой деревне, один огонь в темноте, резкий передний план, дальше крупный мазок. Поверх ничего не лежит: слова проступают в краске, в тёмной части кадра.
// Формат один на все выборы, просил Андрей 24 декабря 2026. Сами страницы по годам и ответам: listy.js.
//   app.page.prepare(1812, 'закрыть', 'пустить')      // пока зритель думает: шрифт и огонь заранее, чтобы потом ничего не дёрнулось
//   const page = app.page.open(1812, 'закрыть', story)   // null, если страницы нет
//   nebo.go({ ...page.way, swap: [...итог, ...page.swap] })   // спуститься с неба прямо в кадр страницы
//   await app.page.play([V, V])                        // показать и уйти камерой к итогу: откуда и куда смотрим в конце
//   app.page.hurry(); app.page.skip()                  // зритель торопит: следующая фраза; «Пропустить»: сразу к итогу
import { T, U, V, clamp, programs, smooth } from './core.js'
import { Fires } from './ogon.js'
import { Ink, hand } from './chernila.js'
import { LEAVES } from './listy.js'
import { PAGE, SOLID_F } from './village.js'
import { Piece, Veil } from './podvizh.js'
import { ease, mist } from './nebo.js'
import { look, zakat } from './years.js'
import { smoke } from './strokes.js'

const READ = 0.040; const LEAST = 2; const ink = q => 0.45 + q.say.length * 0.010      // сколько читать один знак и самое меньшее; за сколько секунд проступает фраза. Было вдвое дольше, Андрей: «слишком медленно»
const line = points => points.length === 1 ? () => points[0] : (c => u => c.getPointAt(clamp(u)))(points.length === 2 ? new T.LineCurve3(...points) : new T.CatmullRomCurve3(points, false, 'centripetal'))
// между двумя видами света (nebo.plain): все числа по одному
const mixed = (a, b, k) => Array.isArray(a) ? a.map((q, i) => mixed(q, b[i], k)) : a + (b - a) * k
// туман (uMist: высота, толщина, густота) приходит и уходит на своём месте
export const blend = (a, b, k) => Object.fromEntries(Object.keys(a).map(n => [n, n === 'uMist' ? [...(a[n][2] ? a[n] : b[n]).slice(0, 2), mixed(a[n][2], b[n][2], k)] : mixed(a[n], b[n] ?? a[n], k)]))
const wait = q => q.lag ?? 1.1; const stay = q => (q.stay ?? Math.max(LEAST, q.say.length * READ))

export class Page {
  constructor (app) { this.app = app; this.on = false; this.ink = new Ink(); this.fire = null; this.things = []; addEventListener('resize', () => this.ink.resize()) }
  leaf (year, key) { return LEAVES[year]?.[key] }
  has (year, key) { return !!this.leaf(year, key) }

  /** шрифт и программы для видеокарты заранее, пока зритель думает над ответом */
  async prepare () { const { app } = this; const year = LEAVES[app.year]; if (!year) return; hand(); const { west } = look(app.year); if (west) app.view.west(west, app.pause).catch(e => console.error(e)); this.dress(); const list = [...this.fire.meshes, ...(year.needs?.(app) || [])]; await programs(app.renderer, list, app.scene, app.camera) }
  /** страница идёт или к ней летит камера: зритель может только торопить и пропускать */
  get busy () { return this.on || this.near }

  /** всё после ответа: камера уходит в небо, опускается в кадр страницы, рассказывает и уходит к итогу. jobs: поставить сам итог, view: откуда его видно в конце. Нет страницы: вернёт false */
  async tell (story, key, { jobs, view, ear }) {
    const { app } = this; const p = this.open(app.year, key, story); if (!p) return false; this.near = true; const quiet = [0.4, () => app.zvuk?.scene(p.sound, { solo: true })]
    await app.nebo.go({ ...p.way, ear, swap: [...jobs, ...p.swap], cues: [quiet] }).done; this.near = false; await this.play(view.map(([x, y, z]) => V(x, z, -y))); return true
  }
  dress () { if (this.fire?.scene !== this.app.scene) this.fire = new Fires(this.app.scene) }

  /** вещь для этого кадра (prep/veshchi.py): поставить на землю или на высоту z. Она остаётся и в итоге, пока рассказ не начнут заново (tidy) */
  thing (name, x, y, deg = 0, { z, size = 1, up = 0, tilt = 0, roll = 0, air = false, lay = 0, shade = null } = {}) { const { app } = this; if (!app.veil) app.scene.add(...(app.veil = new Veil(app.land, SOLID_F)).meshes); const q = new Piece(app.goods, name, app.veil, shade, air); app.scene.add(q.mesh); q.home = app.scene; this.things.push(q); const a = deg * Math.PI / 180; const e = new T.Matrix4().makeRotationY(a).multiply(new T.Matrix4().makeRotationZ(tilt)).multiply(new T.Matrix4().makeRotationX(roll)); const f = V(1, 0, 0).transformDirection(e); const u = V(0, 1, 0).transformDirection(e); const l = V(0, 0, -1).transformDirection(e); if (lay) { const h = (i, j) => app.land.height(x + i, -y - j); u.set((h(-1, 0) - h(1, 0)) / 2 * lay, 1, (h(0, 1) - h(0, -1)) / 2 * lay).normalize(); f.addScaledVector(u, -f.dot(u)).normalize(); l.crossVectors(u, f) } q.pose(V(x, z ?? app.land.height(x, -y) + up, -y), f, l, u, size); return q }

  /** дым на странице: list и big как в strokes.js. Живёт, пока рассказ не начнут заново, спрятать: hide() */
  smoke (list, big) { const { app } = this; const { land } = app; const mesh = smoke(list.map(([x, y, h]) => [x, y, land.height(x, -y) + h]), big); app.scene.add(mesh); const q = { mesh, home: app.scene, veil: { meshes: [] }, hide () { mesh.visible = false }, gone () { mesh.geometry.dispose(); mesh.material.dispose() } }; this.things.push(q); return q }
  /** вытоптать землю под вещами страницы: spots как в land.soil. Трава и краска вернутся в tidy */
  earth (spots) { const { land, view } = this.app; this.grass ??= { land, cn: land.cn.slice() }; for (const [x, y, hu, hv, a] of spots) land.trample(x, y, hu * 0.8, hv * 0.8, a, 0); view.wear(spots) }

  spot ([x, y, h, flat]) { const { land } = this.app; return V(x, flat ? h : Math.max(land.height(x, -y), land.water) + h, -y) }
  open (year, key, story) {
    const make = this.leaf(year, key); if (!make) return null; const { app } = this; this.dress(); const old = zakat(app.year); const plain = app.nebo.plain(old); this.tidy(); this.v = {}; this.dt = 0; this.lit = 1; this.i = 0; this.phase = ''; const o = this.o = make({ app, story, page: this, plain }); this.story = story; this.cut = false; this.plain = o.plain || app.nebo.plain(); app.chas.leaf = this.dawn = old ? { k: 1, sun: old.sun, stay: !!o.plain, done: false } : null; this.moods = o.moods; this.mood = o.moods[0]
    this.cam = o.cam.map(q => this.spot(q)); this.look = o.at.map(q => this.spot(q)); const flat = p => [p.x, -p.z, p.y]; this.long = o.words.reduce((s, q) => s + wait(q) + ink(q) + stay(q), 0) + 4
    return { way: { to: [flat(this.cam[0]), flat(this.look[0])], lens: this.wide(o.lens), free: true, high: o.high, down: o.down, mood: o.moods[0], evening: 1 }, swap: [() => app.view.turnWest(), ...(o.soil ? [() => this.earth(o.soil)] : []), ...o.set || [], () => { this.lights(0); app.led?.(); this.freeze(true) }], sound: o.sound }
  }
  /** на узком экране слова ложатся вниз, а кадр чуть шире */
  wide (f) { return innerWidth < innerHeight ? f * 0.82 : f }
  freeze (on) { const { led } = this.app.folk || {}; if (led) led.still = on }
  lights (t) { (this.o.fires || []).forEach((q, i) => { const f = typeof q === 'function' ? q(t, this) : q; const lit = (f.lit ?? 1) * (this.lit ?? 1); this.fire.set(i, { ...f, power: f.power * lit, lit }) }); this.fire.step(U.uTime.value) }
  /** число, которое само плавно идёт к цели, за tau секунд почти доходит: p.soft('жар', 0.4, 3). Первое значение встаёт сразу */
  soft (name, to, tau = 2) { const was = this.v[name]; return (this.v[name] = was === undefined ? to : was + (to - was) * (1 - Math.exp(-this.dt * 2.5 / tau))) }

  play (end) {
    const { app, o } = this; this.end = end; this.on = true; this.T = this.T0 = 0; this.t = 0; this.i = -1; this.phase = 'слова'; this.shift = null; this.dark = 0; this.fired = this.ahead = 0; this.owed = []; app.rig.lock = true; document.body.classList.add('page'); app.nebo.wear(this.mood)
    const tall = innerWidth < innerHeight; this.ink.lay(o.words.map(q => q.say), tall ? o.tall || [0.07, 0.64, 0.86, 0.31] : o.box, { size: o.size, soft: o.soft, old: o.old ?? 0.6, breaks: o.words.flatMap((q, i) => q.leaf ? [i] : []) }); const [cx, cy, r, k] = tall ? [0.5, 0.1, 0.7, 0.85] : o.nook || [0.25, 0.5, 0.7, 0]; this.nook = k; PAGE.uNook.value.set(cx, cy, r, 0); document.querySelector('#told').textContent = ''
    const done = new Promise(done => { this.done = done }); this.focus(0); this.stand(this.cam[0], this.look[0], this.wide(o.lens)); this.next(); if (this.cut) this.live(); return done
  }
  focus (k) { const [near, far, more] = this.o.focus; PAGE.uFocus.value.set(near, far, more * k, 1); PAGE.uNook.value.w = this.nook * k * (1 - this.dark); PAGE.uPen.value = this.dark > 0.5 ? 1 : 0 }
  /** чернила темнеют на снегу и на небе (0…1), тёмный угол под словами при этом уходит. На полпути слов не видно: светлое в тёмное перетекает через пустоту */
  shadeInk (k) { this.dark = k; PAGE.uInk.value.z *= smooth(0.12, 0.92, Math.abs(k * 2 - 1)) }

  /** следующая фраза */
  next () {
    this.i++; this.t = 0; this.fired = this.ahead; this.ahead = 0; this.old = this.shown || 0; const q = this.o.words[this.i]; if (!q) { this.phase = 'пауза'; return } if (q.mood !== undefined) { const to = this.moods[q.mood]; if (q.sec === 0) { this.shift = null; this.mood = to; this.app.nebo.wear(to) } else this.shift = { from: this.mood, to, sec: q.sec ?? 6, t: 0 } }      // sec: 0 вместе со сменой плана, в тот же кадр
    
    if (q.shot) { const { cam, at, lens = this.o.lens, focus = this.o.focus } = q.shot; this.cam = cam.map(c => this.spot(c)); this.look = at.map(c => this.spot(c)); this.o = { ...this.o, lens, focus }; this.T0 = this.T; this.stand(this.cam[0], this.look[0], this.wide(lens)) }
    q.on?.(this); if (this.i === this.o.words.length - 1) this.app.zvuk?.bed?.(0.15, 3.5)
  }
  /** слышно, как пишут: скрип пера, пока фраза проступает */
  pen (on) { if (on === !!this.writes) return; this.writes = on; this.app.zvuk?.pero?.(on) }
  /** звук перед фразой. Запись ещё едет: попробуем чуть позже, но не дольше трёх секунд */
  voice ([, name, n], left = 3) { const { zvuk } = this.app; if (!zvuk?.on) return; if (typeof name === 'function') return name(zvuk); if (zvuk.once(name, n) === false && left > 0) this.owed.push({ cue: [0, name, n], wait: 0.5, left: left - 0.5 }) }
  words (dt) {
    for (const q of this.owed.splice(0)) if ((q.wait -= dt) > 0) this.owed.push(q); else this.voice(q.cue, q.left)
    const q = this.o.words[this.i]; if (!q) { if ((this.t += dt) > 1.6) this.live(); return } this.t += dt; const cues = q.cues || []; while (this.fired < cues.length && this.t >= cues[this.fired][0]) this.voice(cues[this.fired++])
    const left = wait(q) + ink(q) + stay(q) - this.t; const soon = this.o.words[this.i + 1]?.cues || []; while (this.ahead < soon.length && soon[this.ahead][0] < 0 && left <= -soon[this.ahead][0]) this.voice(soon[this.ahead++])
    const fresh = this.ink.fresh(this.i); const a = wait(q); // новый план: прежние слова ушли ещё до склейки, на чужой картине их быть не должно
    if (fresh && this.t < a) { this.ink.show(this.i, q.shot ? 0 : 1 - smooth(a - 0.9, a - 0.1, this.t)); return }
    const f = clamp((this.t - a) / ink(q)); this.pen(f > 0 && f < 1); if (f > 0 && !q.told) { q.told = true; document.querySelector('#told').textContent = q.say } if (this.i || f > 0) this.ink.show(this.i + f, this.o.words[this.i + 1]?.shot ? smooth(0, 0.8, left) : 1); if (this.t > a + ink(q) + stay(q)) this.next()
  }
  /** проступает: дописать разом; уже видно: дальше */
  hurry () { if (!this.on) { this.app.nebo.hurry(); return } if (this.phase === 'уход') return; const q = this.o.words[this.i]; if (!q) { this.t = 9; return } const a = wait(q); if (this.t < a + ink(q)) this.t = Math.max(this.t, this.t < a - 0.4 ? a - 0.4 : a + ink(q)); else this.next() }
  skip () { if (!this.busy) return; this.cut = true; if (this.on) { if (this.phase !== 'уход') this.live() } else this.app.nebo.hurry(2.8) }

  /** картина оживает: свет возвращается, люди шевелятся, камера уходит к итогу */
  live () {
    const { app, o } = this; if (o.hold?.(this)) return; this.phase = 'уход'; this.pen(false); this.t = 0; this.seen = PAGE.uInk.value.x; this.shift = null; this.was = this.mood; this.freeze(false); o.live?.(this); app.zvuk?.scene(o.after || null, { sec: 8 }); const [p, at] = this.end; const c = app.camera.position.clone(); const b = this.aim.clone()
    this.sec = (o.out?.sec ?? 8) * (this.cut ? 0.55 : 1); this.p = line([c, ...(o.out?.cam || []).map(q => this.spot(q)), p]); this.a = line([b, ...(o.out?.at || []).map(q => this.spot(q)), at]); this.lens = app.angle; if (app.calm) this.sec = 2.4
  }
  leave () {
    const { app, t, sec } = this; const u = ease(clamp(t / sec)); const k = smooth(0, sec * 0.8, t); app.nebo.wear(blend(this.was, this.plain, k)); if (this.dawn && !this.dawn.stay) this.dawn.k = 1 - k; this.lit = this.o.keep ? 1 : 1 - smooth(0.05, 0.6, t / sec); this.focus(1 - smooth(0.05, 0.7, t / sec)); if (this.seen > 0) this.ink.show(this.seen, 1 - smooth(0, 1.3, t))
    if (app.calm) { mist(app.nebo.air, 1 - Math.abs(t / sec * 2 - 1)); if (t > sec / 2) this.stand(...this.end, app.wide) } else this.stand(this.p(u), this.a(u), this.lens + (app.wide - this.lens) * u); if (t >= sec) this.finish()
  }
  finish () { const { app } = this; this.on = false; this.ink.gone(); this.focus(0); PAGE.uFocus.value.w = 1; PAGE.uPen.value = 0; this.fire.gone(); this.fire = null; app.nebo.mood = null; app.nebo.wear(this.plain); if (this.dawn) { this.dawn.done = true; if (!this.dawn.stay) app.chas.leaf = null } app.lens(app.wide); app.rig.lock = false; app.rig.put(...this.end.map(q => q.clone())); document.body.classList.remove('page'); this.o.done?.(this); for (const q of this.o.words) q.told = false; this.done() }

  /** убрать вещи страницы. Зовёт рассказ, когда начинается сначала */
  tidy () { for (const q of this.things) this.drop(q); this.things = []; const { grass, app } = this; this.grass = null; if (grass && grass.land === app.land) { app.land.cn.set(grass.cn); app.view.wear([]) } }
  // место для тени возвращаем: после десятка повторов оно бы кончилось, а тень убранной вещи осталась бы на земле
  drop (q) { q.hide(); if (q.rows) q.veil.n = Math.min(q.veil.n, q.row); q.home.remove(q.mesh); const { meshes } = q.veil; const i = meshes.indexOf(q.mesh); if (i >= 0) meshes.splice(i, 1); q.gone() }

  stand (p, at, lens) { const { camera, rig } = this.app; this.aim = at.clone(); camera.position.copy(p); camera.up.set(0, 1, 0); this.app.lens(lens); camera.lookAt(at); camera.updateMatrixWorld(); rig.pos.copy(p) }
  move (dt) {
    dt = Math.min(dt, 0.1); this.dt = dt; this.T += dt; const { app, o } = this; this.lit = 1
    if (this.phase !== 'уход') {
      const u = app.calm ? 0 : clamp((this.T - this.T0) / (this.long - this.T0)); const p = this.cam.length > 1 ? this.cam[0].clone().lerp(this.cam[1], u) : this.cam[0]; const at = o.aim ? this.spot(o.aim(this)) : this.look.length > 1 ? this.look[0].clone().lerp(this.look[1], u) : this.look[0]; const way = o.way?.(this); if (way) this.stand(way[0], way[1], this.wide(way[2])); else this.stand(p, at, this.wide(o.lens)); this.focus(smooth(0, 1.6, this.T)); const s = this.shift
      if (s) { s.t += dt; this.mood = blend(s.from, s.to, smooth(0, s.sec, s.t)); app.nebo.wear(this.mood); if (s.t >= s.sec) this.shift = null } this.words(dt)
    }
    if (this.phase === 'уход') { this.t += dt; this.leave() } o.step?.(this, dt); if (this.on) this.lights(this.T)
  }
}

// Чугунка: из мая 1861 года в апрель 1873-го. Приём из карты переходов Андрея: вечер, по горизонту тянется дым паровоза, издалека гудок; поезда не видно. Песня ямщика обрывается на полуслове.
// Камера встаёт над большой дорогой. По ней уходит к горизонту бричка, а за полями появляется нитка дыма. Гудок, песня оборвалась, и всё замерло. После тишины от горизонта к нам идёт тень, как от тучи:
// за ней уже другой год. Он приходит с той же стороны, что и чугунка, забирает с дороги бричку и последним доходит до крайних изб у самой камеры.
// Прежний год к этой минуте снят один раз и стоит, рисуется только новый, поэтому тяжелее обычного кадр не становится. Стык идёт по самой земле: у каждой точки кадра известно, сколько до неё метров. Поверх экрана ничего не лежит.
//   PAIRS['1861-1873'] = { by: 'dym' } в perehod.js
import { Pass, T, U, V, clamp, dressed, garb, smooth, target, twin, wear } from './core.js'
import { Dym, PACE } from './dym.js'
import { Sign } from './kraska.js'
import { ease, slide } from './nebo.js'
import { look } from './years.js'

const RAD = Math.PI / 180; const SONG = '1861-1873'
// Секунды. NEAR: встали над дорогой, пора собирать новый год; SMOKE: паровоз тронулся, слева из-за края кадра дым покажется секунд через пять; BLOW: гудок, на нём обрывается песня (звук/muzyka.js); WAVE: пошла тень, а не готов новый год, ждём; OVER: дошла до нас; DAY: вечер сменился днём; END: год растаял
const NEAR = 6; const SMOKE = 3; const BLOW = 25.2; const WAVE = 27.4; const OVER = 36.2; const DAY = 41.5; const END = 43
const FROM = [[51.5, -76, 20.5, true], [134, 60, 9, true]]; export const DOROGA = [[60, -62, 16, true], [140, 60, 11, true]]      // откуда едем и где встаём: внизу крайние избы и постоялый двор, большая дорога уходит на северо-восток. Отсюда же начинается фильм года (filmy.js)
const CART = [96, -51]; const LEAVES = 11.2               // где бричка в эту секунду: под нижним краем кадра, едет от нас на север

// вечер один на оба года, иначе стык был бы виден по цвету
const DUSK = { uSunC: [3.95, 1.82, 0.504], uSkyC: [0.368, 0.385, 0.846], uLowC: [0.33, 0.27, 0.18], uHazeA: [0.598, 0.396, 0.446], uHazeB: [1.299, 0.576, 0.234], uHaze: [90, 760, 0.94] }; const NAMES = Object.keys(DUSK)

// Прежний год A снят, новый год B живой. uAt: на каком расстоянии от нас сейчас тень, метры. Новое видно там, где и прежняя, и новая вещь дальше неё: ближнее дерево стоит целиком, пока тень до него не дойдёт
const FRONT = /* glsl */`uniform sampler2D uA, uAd, uB, uBd; uniform mat4 uInv; uniform float uAt, uGone;
vec3 spot(float z) { vec4 h = uInv * vec4(vec3(vUv, z) * 2. - 1., 1.); return h.xyz / h.w; }
// uGone: у самых ног тень растаяла, иначе ближнее дерево посветлело бы рывком
// на сколько тень прошла эту точку: логарифм, потому что вдали метры сжаты. Край рваный, крупными мазками
float past(vec3 P, float z) { if (z >= 1.) return 9.; vec2 d = P.xz - uEye.xz; return log(max(length(d), 1.) / uAt) + (textureLod(uFluff, P.xz / 210., 0.).r - .5) * .34 + (vn(P.xz * .16 + P.y * .22) - .5) * .13; }
void main() { float za = textureLod(uAd, vUv, 0.).r, zb = textureLod(uBd, vUv, 0.).r, a = past(spot(za), za), b = past(spot(zb), zb), m = smoothstep(-.012, .012, min(a, b)); vec3 c = mix(textureLod(uA, vUv, 0.).rgb, textureLod(uB, vUv, 0.).rgb, m);
  // сама тень: гуще всего на стыке, впереди сходит на нет быстро, позади тает долго
  float x = mix(a, b, m), dark = x > 8. ? 0. : smoothstep(-.85, -.06, x) * (1. - smoothstep(.10, 1.25, x)); c *= mix(vec3(1.), vec3(.50, .54, .68), dark * (1. - uGone));
  o = vec4(c, 1.); gl_FragDepth = m > .5 ? zb : za; }`

class Front {
  constructor () { this.pass = new Pass(FRONT, { uA: { value: null }, uAd: { value: null }, uB: { value: null }, uBd: { value: null }, uInv: { value: new T.Matrix4() }, uAt: { value: 0 }, uGone: { value: 0 } }); Object.assign(this.pass.m, { depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth }); this.rt = null }
  size (w, h) { this.free(); this.rt = target(w, h, 0) }
  free () { this.rt?.depthTexture.dispose(); this.rt?.dispose(); this.rt = null }
  gone () { this.free(); this.pass.m.dispose() }
  run (renderer, camera, a, b, at, gone) { const u = this.pass.u; u.uA.value = a.texture; u.uAd.value = a.depthTexture; u.uB.value = b.texture; u.uBd.value = b.depthTexture; u.uAt.value = at; u.uGone.value = gone; u.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); this.pass.run(renderer, this.rt); return this.rt }
}

export class Chugunka {
  constructor (app, year) {
    const { rig, camera } = app; this.app = app; this.year = year; this.face = look(year); this.t = 0; this.age = 0; this.rate = 1; this.place = null
    // прежний год с этой минуты рисуется в своём свете, новый собирается рядом
    this.old = { view: app.view, scene: app.scene, garb: garb(), teams: app.teams }; const { air } = look(app.year); this.eve = air.eve; this.sky0 = air.day.map((c, i) => c.map((x, j) => x + (air.eve[i][j] - x) * app.nebo.k)); wear(twin(this.old.garb)); this.base = twin(this.old.garb)
    this.from = FROM.map(p => app.kino.spot(p)); this.to = DOROGA.map(p => app.kino.spot(p)); const [p, at] = this.from; this.aim0 = camera.position.clone().addScaledVector(camera.getWorldDirection(V(0, 0, 0)), 60); this.lens0 = app.angle || 40
    rig.glide = null; rig.ride(p, at, false); this.ride = rig.glide.at; rig.glide = null; app.kino.back()
    this.dym = new Dym(app.scene); app.both = this; document.body.classList.add('up', 'leap'); app.music?.(year, 'in'); app.sound?.turn(year)
  }
  hurry () { this.rate = 1.6 }

  move (dt) {
    // тяжёлый кадр не должен превращаться в рывок: камера идёт ровно, пусть и медленнее
    dt = Math.min(dt, 0.05) * this.rate; const was = this.t; let t = was + dt; this.age += dt; if (was < NEAR && t >= NEAR) this.build(); if (t > WAVE && !this.here) t = Math.max(was, WAVE)
    if (!this.blown) { t = Math.min(t, BLOW); if (t >= BLOW || this.hushed(t)) { this.blown = true; t = BLOW; this.app.music?.(this.year, 'snap'); this.app.zvuk?.once('gudok') } }
    if (!this.new && this.here && t >= WAVE) this.swap(); this.t = t = Math.min(t, END); if (!this.passed && t >= OVER) this.pass()
    this.look(t); this.cart(t); this.smoke(dt); this.air(t); this.write(t); this.voice(t); const { camera, rig } = this.app; rig.pos.copy(camera.position); camera.updateMatrixWorld()
    if (t < END) return true; this.finish(); return false
  }
  /** песня идёт по своим часам, и гудок обязан попасть ровно на её обрыв, даже если картинка от неё отстала */
  hushed (t) { const n = this.app.tune?.now; const sings = n?.key === SONG && n.ends === Infinity; if (sings) this.sang = true; return !!this.sang && t > BLOW - 4 && (!sings || n.el.currentTime > n.p.to - 0.14) }

  // ---------------------------------------------------------------- взгляд
  /** переезд к дороге, потом медленно вперёд; к гудку камера встаёт и до конца не шелохнётся: прежний год снят с этого места */
  look (t) {
    const { app } = this; const { camera } = app; const [p0, a0] = this.from; const [p1, a1] = this.to
    if (t < NEAR) { const k = t / NEAR; camera.position.copy(this.ride(k)); aim.copy(this.aim0).lerp(a0, ease(clamp(k * 1.12))); app.lens(this.lens0 + (40 - this.lens0) * ease(k)) } else { const u = slide(0, 0, 1, 0, 1, clamp((t - NEAR) / (BLOW - 0.6 - NEAR))); camera.position.lerpVectors(p0, p1, u); aim.lerpVectors(a0, a1, u); app.lens(40) }
    const hand = smooth(NEAR, NEAR + 2, t) * (1 - smooth(BLOW - 3, BLOW - 0.4, t)); aim.x += 0.34 * Math.sin(this.age * 0.6) * hand; aim.y += 0.26 * Math.sin(this.age * 0.83) * hand; camera.up.set(0, 1, 0); camera.lookAt(aim)
  }
  /** бричка, которая ходит по дороге в 1861-м, выезжает справа из-за края и уходит от нас к горизонту. Переставляем её, пока не видно: за кадром или точкой вдали */
  cart (t) {
    const { teams } = this.old || {}; if (this.sent || !teams || t < 4.8 || t > LEAVES + 2) return; const b = teams.teams.find(o => o.fast); if (!b) { this.sent = true; return } if (b.seen && b.d < 170) return
    this.sent = true; const { line } = teams; let best = 0; let near = 1e9; for (let s = 0; s < line.long; s += 1) { line.at(s, v); const d = Math.hypot(v.x - CART[0], -v.z - CART[1]); if (d < near) { near = d; best = s } } b.to = -1; b.from = line.long - best - b.pace * (U.uTime.value + LEAVES - t)
  }
  /** паровоз идёт сам по себе, ему до нас дела нет: дым движется и в тишине, и после */
  smoke (dt) { if (this.t < SMOKE) return; this.s = (this.s || 0) + dt * PACE; const k = smooth(0, 60, this.s); this.dym?.set(this.s, k); const d = this.here && this.app.story?.dym; if (d) this.app.story.train(this.s, k) }

  // ---------------------------------------------------------------- воздух: оба года в одном вечере, потом новый выходит в день
  air (t) {
    const { app, eve } = this; const tint = (from, k, a, b) => { for (const n of NAMES) U[n].value.copy(from[n]).lerp(v.set(...DUSK[n]), k); for (const u of [U.uSkyD, U.uSkyE]) u.value.forEach((q, i) => q.set(...a[i]).lerp(v.set(...b[i]), k)) }
    if (this.old && !this.shot) dressed(this.old.garb, () => { const k = smooth(0.4, 9, t); tint(this.base, k, this.sky0, eve); U.uFall.value = this.base.uFall * (1 - smooth(NEAR, 20, t)); if (t < 9.6) this.old.view.heaven() })
    if (!this.new) return
    const k = 1 - smooth(OVER - 0.4, DAY, t); const { air } = this.face; tint(this.day, k, air.day, eve); U.uCover.value.copy(this.day.uCover).lerp(this.base.uCover, k); if (t < DAY + 0.2) app.view.heaven()
  }
  voice (t) { const { zvuk } = this.app; if (!zvuk) return; this.cues ??= [[0.6, 'voz'], [28, 'sostav']]; while (this.cues.length && t >= this.cues[0][0]) zvuk.once(this.cues.shift()[1]) }

  // ---------------------------------------------------------------- новый год
  build () { const { app } = this; const fail = e => { console.error(e); location.search = '?god=' + this.year }; app.load(this.year).then(() => app.turn(this.year, () => true, true)).then(() => { app.kino.ready(); if (app.teams) app.teams.hush = true; this.here = true }).catch(fail) }
  /** новый встаёт за тенью: небо, облака и свет у него те же, что у прежнего */
  swap () { this.new = true; this.day = twin(garb()); for (const n of ['uSail', 'uDrift']) { const a = this.old.garb[n]; if (a?.copy) U[n].value.copy(a); else if (a !== undefined) U[n].value = a } this.front = new Front(); this.front.size(this.w, this.h) }
  /** тень дошла до нас: прежнего года больше нет ни в одной точке кадра */
  pass () { this.passed = true; this.old.view.gone(); this.old = null; this.dym = null; this.front.gone(); this.front = null; this.app.tidy?.(); this.app.music?.(this.year, 'down') }
  size (w, h) { this.w = w; this.h = h; if (this.old && this.old.view !== this.app.view) { this.old.view.size(w, h); this.shot = null } if (this.front) this.front.size(w, h) }
  draw () {
    const { app, old } = this; const { camera, renderer } = app; if (!this.w) this.size(renderer.domElement.width, renderer.domElement.height); if (!old) return app.view.draw(); if (!this.new) return dressed(old.garb, () => old.view.draw())
    if (!this.shot) dressed(old.garb, () => { this.shot = old.view.shoot() })
    // по экрану тень идёт почти ровно: считаем угол вниз от горизонта, метры из него
    const u = clamp((this.t - WAVE) / (OVER - WAVE)); const down = (0.35 + 41 * u ** 1.7) * RAD; app.view.oil(this.front.run(renderer, camera, this.shot, app.view.shoot(), 17 / Math.tan(down), smooth(OVER - 1.7, OVER - 0.1, this.t)))
  }

  // год встаёт в небе над горизонтом и тает
  write (t) {
    if (t < 30) return
    if (!this.sign) { this.sign = new Sign(this.app, this.year, this.face.line || 'Деревня N', this.face.cream); const f = this.to[1].clone().sub(this.to[0]).setY(0).normalize(); const all = 2000 * Math.tan(20 * RAD); const h = this.sign.mesh.geometry.attributes.position; const wide = Math.hypot(h.getX(1) - h.getX(0), h.getZ(1) - h.getZ(0)); const x = Math.min(SKY[0], Math.max(0, this.app.camera.aspect * 0.95 - wide / 2 / all)); const y = SKY[1]; for (let i = 0; i < 4; i++) h.setXYZ(i, h.getX(i) - f.z * all * x, h.getY(i) + all * y, h.getZ(i) + f.x * all * x); h.needsUpdate = true }
    const { u } = this.sign; const go = clamp((t - 40) / (END - 40)); u.uLit.value = smooth(30.4, 34, t); u.uGo.value = Math.max(0.3 * (1 - smooth(30.6, 34.4, t)), go)
  }
  finish () { const { app } = this; app.both = null; this.sign?.gone(); U.uSkyE.value.forEach((q, i) => q.set(...this.face.air.eve[i])); app.view.heaven(); app.lens(40); app.rig.put(...this.to); document.body.classList.remove('up', 'leap') }
}
const SKY = [0.42, 0.2]      // куда сдвинуть год от обычного места: вправо и вверх, в долях полукадра. Слева дым, и он не должен идти за буквами
const v = V(0, 0, 0); const aim = V(0, 0, 0)

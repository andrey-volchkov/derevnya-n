// Времена года на глазах: осень, зима и весна в той же самой деревне, без подмены картинки. Нужны 1886 году (tesno.js): после ответа камера почти стоит, а перед ней проходит год.
// Время одно число s: 0 октябрь, 1 ночь, лист облетел и пошёл снег, 2 зима, 3 оттепель, 4 весна. Всё, что меняется, считается из него, поэтому его можно вести быстрее, медленнее и вернуть в ноль.
//   const pora = new Pora(app, 'склон')
//   await pora.ready(pause)          // привезти и собрать: земля под снегом и весной, новые дворы. Прятать нечего, пока s = 0, всё как было
//   pora.sky([[0, mood], [1, mood], ...])      // свет на всём пути, те же наборы чисел, что у nebo.plain
//   pora.go(2, 6)                    // идти к зиме, дойти примерно за шесть секунд
//   pora.step(dt)                    // каждый кадр; pora.mood это свет на сейчас
//   pora.back()                      // снова октябрь
import { Pass, T, U, V, bin, clamp, col, image, smooth, tex } from './core.js'
import { Techenie } from './techenie.js'
import { tones } from './strokes.js'
import { look } from './years.js'

export const FILES = { 'роща': 'roshcha', 'склон': 'sklon', 'дорога': 'doroga' }
const SIZE = 2048; const YEAR = 1886; const WINTER = 1812; const SPRING = 1873      // чьи краски берём: зима двенадцатого года, апрель семьдесят третьего
// земля: снег ложится и сходит пятнами, поэтому у каждой точки своя минута. Тонкая крупа зерна, иначе край пятна виден как линия
const GROUND = /* glsl */`uniform sampler2D uA, uB, uC; uniform vec2 uHalf; uniform float uK, uTurn;
void main() { vec2 w = (vUv * 2. - 1.) * uHalf.x; float far = uHalf.y, n = .55 * vn(w / mix(5., 24., far) + 3.) + .30 * vn(w / mix(1.7, 9., far) + 11.) + .15 * vn(w / mix(17., 80., far)); n = (n - .5) * 1.25 + .5; float k = smoothstep(n - .13, n + .13, uK * 1.30 - .15); vec3 base = uTurn > .5 ? texture(uC, vUv).rgb : texture(uA, vUv).rgb; o = vec4(mix(base, texture(uB, vUv).rgb, k), 1.); }`
const ground = () => { const rt = new T.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, format: T.RGBAFormat, type: T.UnsignedByteType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); rt.texture.colorSpace = T.NoColorSpace; rt.texture.anisotropy = 8; return rt }
const picture = im => tex(im, { wrap: T.ClampToEdgeWrapping, mips: false })
/** между двумя наборами красок (tones), прямо в те же числа, из которых рисует трава */
const pour = (to, a, b, k) => { for (const n in a) { if (typeof a[n] === 'number') to[n].value = a[n] + (b[n] - a[n]) * k; else to[n].value.forEach((q, i) => q.copy(a[n][i]).lerp(b[n][i], k)) } }
const w = V(0, 0, 0)

const kept = {}
/** привезти файлы заранее, пока зритель думает */
export const fetch86 = key => kept[key] ??= Promise.all([bin(`1886-${FILES[key]}.bin`), ...['1886-zima-far', '1886-vesna-far'].map(n => kept[n] ??= image(n + '.jpg')), image(`1886-${FILES[key]}-zima.jpg`), image(`1886-${FILES[key]}-vesna.jpg`)]).catch(e => { delete kept[key]; throw e })

export class Pora {
  constructor (app, key) {
    this.app = app; this.key = key; this.view = app.view; this.land = app.land; this.s = 0; this.v = 0; this.goal = 0; this.rate = 0; this.yards = new Map(); this.path = null; this.mood = null; this.told = -1
    const { paint } = this.view; this.paint = paint; const { G } = paint; this.looks = [YEAR, WINTER, SPRING].map(look); this.tones = this.looks.map(tones); this.was = { near: G.uGn.value, far: G.uGf.value, cn: this.land.cn.slice(), sh: U.uSh.value, m: U.uShM.value.clone(), r: U.uShR.value.clone(), fall: U.uFall.value, petal: U.uPetal.value }; this.shades = []
    this.trees = paint.groves.map(q => this.tree(q))
  }
  // у каждой породы свои краски листа и веток: осенью, зимой, весной
  tree (q) {
    const [a, b, c] = this.looks.map(l => l.leaves[q.k].slice(0, 3).map(col)); const { leaf, twig } = q; const own = [twig.u.uDark, twig.u.uMid, twig.u.uTop].map(u => u.value.clone()); const green = !this.looks[2].bare[q.k]
    return { q, own, winter: b, spring: c, fall: a, share: [this.looks[1].leaves[q.k][3], this.looks[2].leaves[q.k][3]], bud: this.looks[2].bud[q.k] || 0, shed: leaf.u.uShed.value, topK: leaf.u.uTopK.value, green, live: q.live, stay: new Float32Array(q.live.length).fill(1) }
  }

  async ready (pause) {
    const [pack, zfar, vfar, znear, vnear] = await fetch86(this.key); const { land, paint } = this; const { G } = paint; await pause(); this.pack = pack
    // голая земля под вещами: утоптанное у столов и телег есть в любое время года
    const near = [znear]; near.push(paint.bare.length ? land.soil(vnear, paint.bare) : vnear); await pause()
    this.maps = []; for (const [i, u, from, z, v, half] of [[0, 'uGn', this.was.near, near[0], near[1], land.half], [1, 'uGf', this.was.far, zfar, vfar, land.far]]) { const b = picture(z); const c = picture(v); const rt = ground(); const pass = new Pass(GROUND, { uA: { value: from }, uB: { value: b }, uC: { value: c }, uHalf: { value: new T.Vector2(half, i) }, uK: { value: 0 }, uTurn: { value: 0 } }); this.maps.push({ u, from, b, c, rt, pass, done: '' }); for (const t of [b, c]) { this.app.renderer.initTexture(t); await pause() } pass.run(this.app.renderer, rt); await pause() }
    this.cover = pack.arr('cover_near').slice(); if (pack.head.objects?.length) { this.yards = await this.view.bring(pack, pause); for (const y of this.yards.values()) for (const q of y.trees) q.yard = true; this.trees = paint.groves.map(q => this.trees.find(t => t.q === q) || this.tree(q)) }
    this.loaded = true
  }
  /** посчитать тень заново, пока солнца нет: облетевший лист, вырубленная роща, новые дворы */
  async shade (name, skip, pause, wide = 0) { const old = { sh: U.uSh.value, m: U.uShM.value.clone(), r: U.uShR.value.clone() }; const rt = await this.view.bake(skip, pause, wide); if (this.gone) { rt.depthTexture.dispose(); rt.dispose(); return } this.shades.push(rt); return old }

  /** свет течёт через весь год одним движением (techenie.js). Дальность тумана ведём в логарифме: от ста метров до десяти глаз видит столько же, сколько от десяти до одного */
  sky (path) { const log = f => ([s, m]) => [s, { ...m, uHaze: [m.uHaze[0], f(m.uHaze[1]), m.uHaze[2]] }]; this.path = new Techenie(path.map(log(Math.log))); this.light() }
  light () { if (!this.path) return; const m = this.mood = this.path.at(this.s); m.uHaze[1] = Math.exp(m.uHaze[1]) }

  /** идти к этой поре и дойти примерно за sec секунд; разгоняется и встаёт плавно */
  go (s, sec) { this.goal = Math.max(s, this.goal); this.rate = Math.max(0.05, (this.goal - this.s) / Math.max(sec, 0.1)) }
  get rest () { return this.goal - this.s < 0.004 }

  /** снег лежит от 0 до 1 */
  get snow () { return smooth(1.02, 1.62, this.s) * (1 - smooth(2.62, 3.52, this.s)) }

  step (dt) {
    const want = Math.min(this.rate * 1.25, (this.goal - this.s) * 1.5); this.v += (want - this.v) * (1 - Math.exp(-dt * 1.8)); this.s = Math.min(this.s + Math.max(this.v, 0) * dt, this.goal); this.light(); this.put()
  }

  /** всё, что зависит от поры, кроме света */
  put (all = false) {
    const { s, paint } = this; const { G, grass, groves } = paint; const snow = this.snow; const turn = s >= 2.1; this.weather(s, snow)
    if (all || Math.abs(s - this.told) > 1e-4) {
      this.told = s; const [A, W, B] = this.tones; const from = turn ? B : A; const k = smooth(0.15, 0.85, snow); pour(grass, from, W, k); grass.uBury.value = snow; U.uSnow.value = snow; const [a, z, b] = this.looks; const base = turn ? b : a
      G.uRich.value = base.rich + (z.rich - base.rich) * k; G.uGreen.value.set(...base.green).lerp(w.set(...z.green), k); U.uEarth.value.set(...base.earth).lerp(w.set(...z.earth), k)
      for (const t of this.trees) this.dress(t, s, snow); for (const y of this.yards.values()) for (const q of y.trees) if (!y.on) q.live.fill(0)
      if (this.maps) for (const m of this.maps) { m.pass.u.uK.value = snow; m.pass.u.uTurn.value = turn ? 1 : 0 }
      if (this.cover && turn !== !!this.sown) { this.sown = turn; this.land.cn.set(turn ? this.cover : this.was.cn); if (turn) for (const [x, y, u, v, a] of paint.bare) this.land.trample(x, y, u * 0.8, v * 0.8, a, 0); this.land.crops.needsUpdate = true }
    }
    this.view.frozen = snow > 0.55; this.earth(snow, turn, all)
  }
  /** земля: дальнюю и ближнюю картинку переписываем по очереди, по одной за кадр, и только пока снег ложится или сходит */
  earth (snow, turn, all) {
    if (!this.maps) return; const { G } = this.paint; const plain = snow < 1e-3 && !turn; const key = `${snow.toFixed(3)} ${turn}`; let left = all ? 2 : 1; this.even = !this.even
    for (const m of this.even ? this.maps : this.maps.slice().reverse()) { if (plain) { G[m.u].value = m.from; continue } if (m.done !== key && left) { m.pass.run(this.app.renderer, m.rt); m.done = key; left-- } if (m.done) G[m.u].value = m.rt.texture }
  }
  /** что летит: сначала сухой лист, потом снег. Меняем одно на другое, пока в воздухе пусто */
  weather (s, snow) {
    const leaves = 0.012 + 0.22 * smooth(0.1, 0.45, s) * (1 - smooth(0.6, 0.93, s)); const { storm = 0.75, calm = 0.05 } = this; const flakes = storm * smooth(1.0, 1.25, s) * (1 - smooth(1.55, 1.95, s)) + calm * smooth(1.6, 1.95, s) * (1 - smooth(2.3, 2.62, s)); this.fall = s < 0.965 ? leaves * (1 - smooth(0.6, 0.95, s)) : flakes; U.uFall.value = this.fall; U.uPetal.value = s < 0.98 ? 2 : 0
    const blow = this.gale ?? 1; const wind = smooth(1.02, 1.2, s) * (1 - smooth(1.6, 1.9, s)) * blow; const { app } = this; if (wind > 0.001) { (app.wind ??= V(0, 0, 0)).set(0.55 + 5.2 * wind, -1.25 - 0.9 * wind, 0.3 + 1.6 * wind); U.uGust.value.copy(app.wind).multiplyScalar(wind) } else if (app.wind) { app.wind = null; U.uGust.value.set(0, 0, 0) }
  }
  /** одно дерево: лист облетает, на ветки ложится снег, потом почки */
  dress (t, s, snow) {
    const { q } = t; const { leaf, twig } = q; const L = leaf.u; const D = twig.u; const spring = s >= 3.3; const bud = smooth(3.45, 4, s)
    L.uShed.value = t.green && spring ? 1 - 0.92 * smooth(3.35, 3.95, s) : t.shed + (1.04 - t.shed) * smooth(0.05 + 0.2 * (1 - t.shed), 1.02, s); const c = t.green && spring ? t.spring : t.fall; [L.uDark, L.uMid, L.uTop].forEach((u, i) => u.value.copy(c[i])); q.core.uTone.value.copy(c[0]).lerp(c[1], 0.22)
    const k = smooth(0.2, 1.4, s); D.uDark.value.copy(t.own[0]).lerp(t.winter[0], k); D.uMid.value.copy(t.own[1]).lerp(t.winter[1], k); if (spring) { D.uTop.value.copy(t.spring[2]); D.uTopK.value = t.green ? 0 : t.share[1] * bud; D.uBud.value = t.green ? 0 : Math.max(0.3, t.bud) * smooth(3.4, 3.5, s); D.uDark.value.lerp(t.spring[0], bud); D.uMid.value.lerp(t.spring[1], bud) } else { D.uTop.value.set(1, 1, 1); D.uTopK.value = t.share[0] * smooth(0.25, 1, snow); D.uBud.value = 0 }
  }

  /** двор стоит: виден сам, его плетень и деревья; дым и свет зажигают отдельно */
  stand (id) { const y = this.yards.get(id); if (y && !y.on) { y.show(true); if (y.smoke) y.smoke.material.uniforms.uPuff.value = 0 } return y }

  back () {
    const { G } = this.paint; this.s = this.v = this.goal = this.rate = 0; this.gone = false; for (const y of this.yards.values()) { y.show(false); y.lamp.value = 0 } for (const t of this.trees) if (!this.mine(t.q)) t.live.set(t.stay)
    this.sown = undefined; if (this.cover) { this.land.cn.set(this.was.cn); this.sown = false; this.land.crops.needsUpdate = true } this.told = -1; this.put(true); for (const t of this.trees) t.q.leaf.u.uShed.value = t.shed; G.uGn.value = this.was.near; G.uGf.value = this.was.far; if (this.maps) for (const m of this.maps) m.done = ''
    U.uSh.value = this.was.sh; U.uShM.value.copy(this.was.m); U.uShR.value.copy(this.was.r); for (const rt of this.shades) { rt.depthTexture.dispose(); rt.dispose() } this.shades = []; U.uFall.value = this.was.fall; U.uPetal.value = this.was.petal; this.app.wind = null; U.uGust.value.set(0, 0, 0); this.view.frozen = false
  }
  /** дерево нового двора, своего или от другого ответа: его показывает только сам двор */
  mine (q) { return !!q.yard }
}

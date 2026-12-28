// Проезд наследника, 1837 год: рассвет на подметённой дороге, день ожидания, пыль на гребне, вид из окна кареты, проезд мимо стола, изнанка парадной избы, ливень и серая деревня после него. Просил Андрей 28 декабря 2026: без выбора, маленькая законченная история почти без слов.
// Людей здесь нет нарочно: вблизи они у нас выходят криво. Ждут стол, хлеб и куры.
// Планы лежат в PLANS тем же видом, что в filmy.js, плюс zero: секунда истории, с которой план начинается. Свет, тени, пыль, следы и дождь считаются от этой секунды (step), поэтому любой кадр можно снять отдельно: tools/film.mjs.
//   play = new Proezd(app); play.step(23.5, план, dt); play.end(досмотрели)
import { T, U, V, clamp, depth, programs, quads, shadowMap, smooth, still, sunDir } from './core.js'
import { Kareta, LANE, NEAR, Pyl, Salon, lane, sway } from './kareta.js'
import { Liven } from './liven.js'
import { PARAD } from './pobelka.js'
import { ROW } from './parad.js'
import { Solnce } from './solnce.js'
import { blend } from './stranica.js'
import { leafShade } from './strokes.js'

// ---------------------------------------------------------------- места
const TABLE = [107.3, 1.7, 24]; const TOP = 0.795      // стол у обочины и высота скатерти
// изба из одной стены, за которую заходит камера: u вдоль стены на север, v к дороге, метры карты
const HOUSE = ROW[1]; const BY = (u, v) => [HOUSE[1] + u * 0.2756 - v * 0.9613, HOUSE[2] + u * 0.9613 + v * 0.2756]
const by = (u, v, h) => [...BY(u, v), h]

export const PLANS = [
  { zero: 0, empty: true, cam: [[97.5, 45, 1.25], [101.2, 44.7, 1.85], [104.6, 44.2, 2.2]], at: [[137, 36.4, 3.0], [137, 36, 3.2]], sec: 9, lens: [30, 32], move: 'both', lines: [[0.9, 'Сказали, что проедет наследник, будущий царь'], [4.9, 'За ночь побелили избы и воткнули вдоль дороги берёзки']] },
  { zero: 9, empty: true, cam: [[105.9, -2.9, 0.98], [106.15, -2.55, 1.0]], at: [[111.4, 8.0, 1.35], [111.6, 8.0, 1.38]], sec: 13, lens: [38, 37], move: 'both', lines: [[1.0, 'Хлеб-соль вынесли к дороге с утра'], [8.0, 'К обеду за хлеб взялись куры']] },
  { zero: 22, empty: true, cam: [[110.4, -16, 1.2], [110.6, -15.4, 1.2]], at: [[125.6, 45, 2.6], [124.9, 42, 2.2]], sec: 6.5, lens: [13, 8], lines: [[2.3, 'Едет!']] },
  { zero: 28.5, empty: true, cam: [[132, 74, 2], [104, -22, 2]], at: [[150, 60, 2], [120, -30, 2]], sec: 12.5, lens: 48, ride: true },
  { zero: 41, empty: true, cam: [[104.0, -2.6, 1.1], [104.2, -2.3, 1.1]], at: [[111.4, 5.4, 1.5], [112.4, 3.6, 1.5], [112.2, 3.2, 1.45]], sec: 6, lens: 42 },
  { zero: 47, empty: true, cam: [by(-1.0, 9.6, 1.55), by(4.8, 7.4, 1.6), by(7.2, 1.6, 1.75), by(6.4, -4.2, 1.8), by(3.6, -7.4, 1.65)], at: [by(0.5, 0, 1.9), by(0.8, 0, 1.8), by(1.6, -0.4, 1.7), by(0.4, -0.4, 1.8), by(-0.9, 0, 2.0)], sec: 9, lens: [38, 42], move: 'both', lines: [[0.6, 'Кто-то разглядел рукав, кто-то только занавеску']] },
  { zero: 56, empty: true, cam: [[106.0, -0.6, 1.14], [106.15, -0.35, 1.12]], at: [[107.9, 2.6, 0.98], [107.8, 2.4, 0.96]], sec: 5.5, lens: [38, 36] },
  { zero: 61.5, empty: true, cam: [by(-3.4, 7.4, 1.5), by(-2.6, 6.2, 1.5)], at: [by(-0.4, 0, 1.75), by(-0.2, 0, 1.7)], sec: 6, lens: [40, 38] },
  { zero: 67.5, empty: true, cam: [[43.6, -20.6, 1.8], [44.8, -18.4, 1.9]], at: [[52, 4, 3], [52.4, 4, 3]], sec: 6.5, lens: 40 },
  { zero: 74, empty: true, cam: [[105.9, -2.9, 0.98], [106.3, -2.3, 1.05]], at: [[111.4, 8.0, 1.35], [110.8, 8.35, 1.12]], sec: 8, lens: [38, 32], move: 'out', lines: [[1.6, 'Берёзки пошли на веники']] }
]
// что зовём у «Звука» и когда. Музыка: файлы зрителя, без них молчит
const CUES = [[0, a => { a.zvuk?.scene('film'); a.chant?.('in', undefined, 'kizhe-1') }], [23.5, a => { a.zvuk?.once('kareta-daleko'); a.chant?.('in', undefined, 'kizhe-2') }], [28.5, a => a.zvuk?.once('kareta-vnutri')], [41, a => a.zvuk?.once('kareta-mimo')], [53, a => a.zvuk?.once('grom')], [57.5, a => { a.zvuk?.once('kapli-1'); a.chant?.('in', undefined, 'kizhe-3') }], [61.5, a => a.zvuk?.once('liven')], [74, a => a.zvuk?.once('kapli-2')]]

// ---------------------------------------------------------------- свет: ключи по времени, между ними плавно
const dome = (low, lowM, mid, midM, top, glow, shade, light, lightM) => [low, lowM, mid, midM, top, glow, shade, light, lightM, light, lightM, shade, light, lightM].map((c, i) => i === 9 || i === 10 ? c.map(x => x * 0.8) : c)
const DAWN = { uSunC: [2.1, 0.98, 0.40], uSkyC: [0.16, 0.21, 0.40], uLowC: [0.09, 0.09, 0.14], uHazeA: [0.24, 0.27, 0.40], uHazeB: [0.74, 0.44, 0.27], uHaze: [26, 300, 0.90], uShade: 0.42, uLamp: 0, uMist: [0.9, 1.3, 0.020], uFall: 0, sky: dome([0.36, 0.30, 0.36], [1.02, 0.56, 0.30], [0.20, 0.26, 0.42], [0.52, 0.38, 0.36], [0.06, 0.11, 0.28], [0.34, 0.15, 0.05], [0.17, 0.18, 0.30], [0.50, 0.37, 0.38], [1.15, 0.66, 0.38]) }
const MORN = { uSunC: [3.6, 2.45, 1.35], uSkyC: [0.25, 0.34, 0.62], uLowC: [0.17, 0.16, 0.16], uHazeA: [0.42, 0.52, 0.70], uHazeB: [1.10, 0.86, 0.60], uHaze: [60, 480, 0.88], uShade: 0.32, uLamp: 0, uMist: [0.9, 1.3, 0.002], uFall: 0, sky: dome([0.66, 0.68, 0.74], [1.50, 1.12, 0.74], [0.32, 0.50, 0.74], [0.78, 0.74, 0.70], [0.07, 0.20, 0.50], [0.46, 0.28, 0.10], [0.36, 0.40, 0.56], [0.98, 0.88, 0.78], [1.50, 1.20, 0.86]) }
const EVE = { uSunC: [4.5, 2.60, 1.10], uSkyC: [0.27, 0.34, 0.62], uLowC: [0.23, 0.17, 0.13], uHazeA: [0.44, 0.46, 0.60], uHazeB: [1.30, 0.86, 0.48], uHaze: [90, 620, 0.88], uShade: 0.42, uLamp: 0, uMist: [0.9, 1.3, 0], uFall: 0, sky: dome([0.62, 0.60, 0.66], [1.65, 1.08, 0.55], [0.30, 0.44, 0.68], [0.95, 0.76, 0.54], [0.07, 0.17, 0.42], [0.55, 0.30, 0.10], [0.36, 0.36, 0.50], [0.98, 0.80, 0.68], [1.70, 1.16, 0.72]) }
const COVER = { uSunC: [0.34, 0.30, 0.26], uSkyC: [0.50, 0.55, 0.66], uLowC: [0.20, 0.19, 0.18], uHazeA: [0.40, 0.44, 0.52], uHazeB: [0.50, 0.50, 0.52], uHaze: [60, 420, 0.90], uShade: 0.8, uLamp: 0, uMist: [0.9, 1.3, 0], uFall: 0, sky: dome([0.52, 0.54, 0.58], [0.66, 0.62, 0.58], [0.34, 0.38, 0.46], [0.42, 0.44, 0.48], [0.20, 0.24, 0.32], [0.04, 0.03, 0.02], [0.20, 0.22, 0.28], [0.44, 0.47, 0.54], [0.58, 0.57, 0.56]) }
const RAIN = { uSunC: [0.10, 0.10, 0.10], uSkyC: [0.44, 0.50, 0.60], uLowC: [0.17, 0.17, 0.17], uHazeA: [0.36, 0.40, 0.46], uHazeB: [0.38, 0.42, 0.47], uHaze: [8, 130, 0.92], uShade: 0.9, uLamp: 0, uMist: [0.9, 1.3, 0], uFall: 0, sky: dome([0.40, 0.44, 0.50], [0.44, 0.47, 0.52], [0.30, 0.34, 0.40], [0.33, 0.37, 0.43], [0.19, 0.22, 0.28], [0, 0, 0], [0.22, 0.25, 0.30], [0.36, 0.40, 0.46], [0.42, 0.45, 0.50]) }
// обработка картины к этому свету, поля как kino в svet.js
const KINO = { DAWN: { glow: 0.24, cut: 0.78, rays: 0.30, ray: [1, 0.66, 0.36], back: 0.5, halo: [0.30, 0.14, 0.05, 18], sat: 1.0, deep: 0.30, cold: [0.93, 0.98, 1.08], warm: [1.05, 1, 0.93] }, EVE: { glow: 0.34, cut: 0.74, rays: 0.45, ray: [1, 0.72, 0.40], back: 0.7, halo: [0.45, 0.24, 0.09, 12], sat: 1.04, deep: 0.36, cold: [0.93, 0.98, 1.08], warm: [1.05, 1, 0.93] }, RAIN: { glow: 0.10, cut: 0.85, rays: 0, back: 0, halo: [0, 0, 0, 20], sat: 0.86, deep: 0.30, cold: [0.96, 1, 1.05], warm: [1, 1, 1] } }

/** тот же свет, но темнее: до восхода */
const dim = (m, k) => ({ ...m, uSunC: m.uSunC.map(x => x * k * k), uSkyC: m.uSkyC.map((x, i) => x * mix([0.62, 0.72, 0.86][i], 1, k)), uLowC: m.uLowC.map(x => x * k), uHazeA: m.uHazeA.map((x, i) => x * mix([0.45, 0.55, 0.75][i], 1, k)), uHazeB: m.uHazeB.map(x => x * k), sky: m.sky.map(c => c.map((x, i) => x * mix([0.28, 0.38, 0.62][i], 1, k))) })
const KEEP = ['uSun', 'uDawn', 'uSunC', 'uSkyC', 'uLowC', 'uHazeA', 'uHazeB', 'uHaze', 'uShade', 'uSail', 'uSh', 'uShM', 'uShR', 'uEve', 'uDrift', 'uSkyE', 'uCover', 'uLamp', 'uFall', 'uMist']
const REGION = [74, 166, -42, 98]      // откуда на дорогу могут лечь тени: x, x, y, y карты
const box = (x0, x1, y0, y1, top = 9) => new T.Box3(V(x0, -2, -y1), V(x1, top, -y0)); const NEARBY = box(92, 152, -24, 62); const EVENING = box(90, 156, -34, 84); const PASSING = box(98, 146, -16, 46); const CREST = box(98, 142, -18, 80)
const SPEED = 7.84      // метров карты в секунду на юг
const mix = (a, b, k) => a + (b - a) * k

/** тени у дороги: та же облегчённая деревня, но только то, что стоит рядом. Солнце идёт по небу, поэтому карту тени пересчитываем каждый кадр */
class Teni {
  constructor (app, more) {
    this.r = app.renderer; const { shade } = app.view.casters; const scene = this.scene = new T.Scene(); const [x0, x1, y0, y1] = REGION; const inside = (x, z) => x > x0 && x < x1 && -z > y0 && -z < y1; this.own = []; const c = V(0, 0, 0)
    for (const o of shade.children) {
      const g = o.geometry; const at = g.attributes; let q = null
      const some = (names, ids) => { const n = new T.InstancedBufferGeometry(); if (g.index) n.setIndex(g.index); for (const [k, a] of Object.entries(at)) n.setAttribute(k, names.includes(k) ? new T.InstancedBufferAttribute(Float32Array.from(ids.flatMap(i => Array.from(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize)))), a.itemSize) : a); n.setDrawRange(g.drawRange.start, g.drawRange.count); n.instanceCount = ids.length; this.own.push(n); return n }
      if (at.iC) continue      // скотина и птица ходят, их тени здесь не нужны
      if (at.iT || at.iA) { const a = at.iT || at.iA; const names = at.iT ? ['iT', 'iR'] : ['iA', 'iB']; const ids = []; for (let i = 0; i < g.instanceCount; i++) if (inside(a.getX(i), a.getZ(i))) ids.push(i); if (ids.length) q = still(some(names, ids), o.material, o.renderOrder) } else if (o.material.uniforms.uAt) {
        const { uAt, uTurn } = o.material.uniforms; const ids = []; for (let i = 0; i < g.instanceCount; i++) if (inside(uAt.value[i].x, uAt.value[i].z)) ids.push(i); if (!ids.length) continue; const pick = u => ({ value: u.value.map((v, i) => i < ids.length ? u.value[ids[i]].clone() : v.clone()) }); const n = quads(g.drawRange.count / 6, g.drawRange.start / 6, ids.length); const m = leafShade({ ...o.material.uniforms, uAt: pick(uAt), uTurn: pick(uTurn) }); this.own.push(m); q = still(n, m, o.renderOrder); this.leaf ??= []; this.leaf.push(n)
      } else { if (!g.boundingSphere) g.computeBoundingSphere(); c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); if (inside(c.x, c.z)) { q = still(g, o.material, o.renderOrder); q.matrix.copy(o.matrixWorld); q.matrixWorld.copy(o.matrixWorld) } }
      if (q) scene.add(q)
    }
    scene.add(...more); this.maps = {}
  }
  target (size) { if (this.maps[size]) return this.maps[size]; const d = new T.DepthTexture(size, size, T.UnsignedIntType); return this.maps[size] = new T.WebGLRenderTarget(size, size, { depthTexture: d, format: T.RedFormat, type: T.UnsignedByteType }) }
  cast (area, size, sun) { const eye = U.uEye.value.clone(); const px = U.uPx.value; shadowMap(this.r, this.scene, area, size, null, sun, this.target(size)); U.uEye.value.copy(eye); U.uPx.value = px }
  gone () { for (const m of Object.values(this.maps)) { m.depthTexture.dispose(); m.dispose() } for (const g of this.leaf || []) { g.index = null; g.dispose() } for (const q of this.own) { if (q.isBufferGeometry) q.index = null; q.dispose() } this.scene.clear() }
}

// ---------------------------------------------------------------- куры: за день перебывали везде. Каждая постоит, клюнет и уже в другом месте, как на снятом за день кино
const PLACES = [[0.30, 0.10, 1], [-0.30, 0.16, 1], [0.02, -0.24, 1], [-0.8, -0.9, 0], [1.1, -0.6, 0], [0.5, 1.2, 0], [-1.3, 0.5, 0], [1.9, 0.4, 0], [2.6, -1.1, 0], [-0.4, 1.7, 0]]
const HENS = 3; const chance = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x) }

export class Proezd {
  constructor (app) {
    this.app = app; const { land, scene, page, view } = { land: app.land, scene: app.scene, page: app.page, view: app.view }; this.last = -1; this.view = view; PARAD.uParad.value.set(1, 0, 0, 0); PARAD.uLiven.value.set(0, 0); PARAD.uSled.value.set(LANE, 0, 0)
    // стол и куры: вещи года, после фильма остаются. Краска у них та же, что у построек, но скатерть дождь не отмывает
    this.wet = { value: new T.Vector4() }; const dress = q => { for (const m of [q.mesh, ...q.hand]) { m.material.defines = { ...m.material.defines, PARAD: 1 }; Object.assign(m.material.uniforms, PARAD, { uParad: this.wet }) } return q }
    this.table = ['stol_hleb', 'stol_kleval'].map(n => dress(page.thing(n, ...TABLE))); this.hens = Array.from({ length: HENS }, () => ['kura_stoit', 'kura_klyuet'].map(n => dress(page.thing(n, TABLE[0], TABLE[1], 0, { size: 1.06 })))); this.serve(false); this.flock(0, false)
    this.shades = [...this.table, ...this.hens.flat()].map(q => { const m = still(q.g, depth('in vec4 position; void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position.xyz, 1.); }'), 10); m.matrix = q.mesh.matrix; m.matrixWorld = q.mesh.matrix; m.matrixWorldAutoUpdate = false; m.userData.of = q.mesh; return m })
    this.car = new Kareta(app.carts, land); this.dust = new Pyl(land); this.salon = new Salon(); const eave = u => { const [x, y] = BY(u, 0.72); return V(x, land.height(...(p => [p[0], -p[1]])(BY(0, 0))) + 2.60, -y) }; this.liven = new Liven(view.paint.G, [eave(-4.6), eave(4.6)], 2.5); this.sun = new Solnce(scene)
    this.meshes = [...this.car.meshes, this.dust.m, this.salon.m, ...this.liven.meshes]; scene.add(...this.meshes); programs(app.renderer, [...this.meshes, ...this.car.dark, ...this.shades], scene, app.camera).catch(e => console.error(e)); this.teni = null
  }
  /** хлеб целый или уже выклеван */
  serve (pecked) { if (this.pecked === pecked) return; this.pecked = pecked; this.table.forEach((q, i) => { q.mesh.visible = i === +pecked }) }
  flock (t, on) {
    if (!on) { for (const h of this.hens) for (const q of h) q.mesh.visible = false; return }
    const { land } = this.app; const a = TABLE[2] * Math.PI / 180; const beat = 0.62; this.hens.forEach((h, i) => {
      const k = Math.floor((t + i * 0.23) / beat); const bold = smooth(14.2, 17.5, t); const spot = chance(k * 0.77 + i, 3 + i * 5) < 0.62 * bold ? i : 3 + Math.floor(chance(k + i * 13, 9) * (PLACES.length - 3)); const [x, y, up] = PLACES[spot]; const X = TABLE[0] + x * Math.cos(a) - y * Math.sin(a); const Y = TABLE[1] + x * Math.sin(a) + y * Math.cos(a); const peck = chance(k * 1.7 + i, 5) < 0.62; const f = up ? Math.atan2(-y, -x) + a + (chance(k, i) - 0.5) * 0.7 : chance(k + 3, i * 7) * 6.28
      h.forEach((q, j) => { q.mesh.visible = j === +peck; if (q.mesh.visible) q.stand(X, Y, f * 180 / Math.PI, { size: 1.06, up: up ? TOP - (land.height(X, -Y) - land.height(TABLE[0], -TABLE[1])) : 0 }) })
    })
  }

  // ---------------------------------------------------------------- свет
  begin () {
    const { app } = this; this.saved = Object.fromEntries(KEEP.map(k => { const v = U[k].value; return [k, Array.isArray(v) ? v.map(q => q.clone()) : v?.clone && !v.isTexture ? v.clone() : v] })); this.day = app.nebo.bright(); const day = { ...app.chas.day }; this.film = day; this.kino = Object.fromEntries(Object.entries(KINO).map(([k, v]) => [k, { ...day, ...v }])); this.empty = app.view.empty
    this.teni = new Teni(app, [...this.car.dark, ...this.shades]); U.uEve.value = 1; this.lit = true
  }
  /** где солнце в секунду t: азимут и высота */
  sunAt (t) { if (t < 9) return [mix(97, 100, t / 9), mix(1.2, 8.5, t / 9)]; if (t < 22) { const w = this.hour(t); return [mix(98, 277, w), mix(17, 13, w) + 35 * Math.sin(Math.PI * w) ** 0.9] } return t < 73.5 ? [277, 13] : [128, 36] }
  /** какая доля дня прошла за план «Ожидание» */
  hour (t) { const u = clamp((t - 9) / 13); return clamp(u * u * (3 - 2 * u) * 0.86 + u * 0.14) }
  mood (t) {
    const { day, film, kino } = this; if (t < 9) return [blend(dim(DAWN, mix(0.42, 1, smooth(0, 5, t))), MORN, 0.25 * smooth(4, 9, t)), kino.DAWN]
    if (t < 22) { const w = this.hour(t); return w < 0.35 ? [blend(MORN, day, smooth(0, 0.35, w)), blend(kino.DAWN, film, smooth(0, 0.35, w))] : [blend(day, EVE, smooth(0.55, 0.96, w)), blend(film, kino.EVE, smooth(0.55, 0.96, w))] }
    if (t < 62) { const a = smooth(52.8, 57.5, t); const b = smooth(57.5, 62, t); return [blend(blend(EVE, COVER, a), RAIN, b), blend(kino.EVE, kino.RAIN, a)] }
    const a = smooth(72, 75.5, t); const b = smooth(75.2, 81, t); return [blend(blend(RAIN, COVER, a), day, b), blend(kino.RAIN, film, b)]
  }
  light (t) {
    const { app } = this; const [m, k] = this.mood(t); app.nebo.wear(m); app.chas.wear(k); U.uEve.value = 1; const [az, el] = this.sunAt(t); const sun = sunDir(az, el); U.uSun.value.copy(sunDir(az, Math.max(el, 4))); U.uDawn.value.copy(sun); const { saved } = this
    const go = this.hour(t); U.uDrift.value = saved.uDrift + 0.85 * go + 0.012 * Math.max(0, t - 22); U.uSail.value.set(saved.uSail.x + 1.5 * go, saved.uSail.y + 0.35 * go); const cover = smooth(50, 58, t) * (1 - smooth(74, 81, t)); U.uCover.value.set(saved.uCover.x + 0.24 * cover, saved.uCover.y + 0.30 * cover); U.uMurk.value = k.over + 0.30 * cover
    const disc = t < 9 ? 1 : t < 22 ? 1 - smooth(0.05, 0.2, go) + smooth(0.8, 0.95, go) : 1 - smooth(52, 55, t); this.sun.aim(sun, clamp(disc) * (t < 60 ? 1 : 0), t < 9 ? 0.25 + 0.4 * t / 9 : 0.7)
  }
  shadows (t) {
    const sun = U.uSun.value; if (t >= 73.5) { if (this.map !== 'day') { this.map = 'day'; const { uSh, uShM, uShR } = this.saved; U.uSh.value = uSh; U.uShM.value.copy(uShM); U.uShR.value.copy(uShR) } return }
    for (const m of this.shades) m.visible = m.userData.of.visible; const moving = t < 28.5 || t >= 41 && t < 47; if (moving) { this.map = 'live'; this.teni.cast(t < 22 ? NEARBY : t < 28.5 ? CREST : PASSING, 2048, sun) } else if (this.map !== 'evening') { this.map = 'evening'; for (const m of this.car.dark) m.visible = false; this.teni.cast(EVENING, 4096, sun) }
  }

  // ---------------------------------------------------------------- шаг
  /** t: секунда истории, o: план */
  step (t, o, dt = 0) {
    const { app } = this; if (!this.saved) this.begin(); for (const [s, f] of CUES) if (this.last < s && t >= s && t < s + 1) f(app); this.last = t; app.view.empty = t < 74
    this.light(t); this.road(t, o); this.rain(t); this.serve(t >= 17.6); this.flock(t, t >= 9.2 && t < 22 || t >= 75.2); if (o.ride) this.ride(t); else this.salon.m.visible = false; this.shadows(t)
  }
  /** карета, следы и пыль */
  road (t, o) {
    const { car, dust } = this; const y = t < 28.5 ? 60 - (t - 25.5) * SPEED : t < 41 ? 74 - (t - 28.5) * SPEED : 6.5 - (t - 42.3) * SPEED; this.y = y; const seen = t >= 22 && t < 28.5 || t >= 41 && t < 47 && y > -60; car.show(seen); if (t >= 22 && t < 47) car.place(y, (200 - y) * 1.0463, t)
    PARAD.uSled.value.set(LANE, t < 41 ? y + 1.4 : Math.max(y + 1.4, -64), t >= 22 && t < 74 ? 1 - smooth(60, 68, t) : 0)
    if (t >= 22 && t < 28.5) dust.blow(y, SPEED, { thick: 0.62, big: 1.5, high: 2.6, life: 7 }); else if (t >= 41 && t < 47) dust.blow(y, SPEED, { thick: 0.62, big: 1.15, high: 1.25, life: 6.5 }); else if (t >= 47 && t < 58) dust.blow(6.5 - (t - 45.4) * SPEED, SPEED, { thick: 0.34 * (1 - smooth(51, 57, t)), big: 1.9, high: 1.5, life: 13 }); else dust.blow(0, 1, { thick: 0 })
  }
  rain (t) {
    const p = PARAD.uParad.value; const w = smooth(58.5, 66, t); p.set(1 - smooth(60, 66, t), mix(w, 0.72, smooth(76, 82, t)), smooth(60.8, 73.5, t) ** 0.9, t < 57.5 ? 0 : clamp((t - 57.5) / 5.5) ** 0.8); PARAD.uLiven.value.set(t < 57.5 || t > 75.5 ? 0 : (0.10 + 0.90 * smooth(59.5, 63, t)) * smooth(57.5, 58.2, t) * (1 - smooth(72.5, 75.4, t)), smooth(62.5, 69, t) * (1 - 0.35 * smooth(74, 82, t))); this.wet.value.set(0, p.y, 0, p.w)
    this.liven.step(Math.max(t - 57, 0), t < 62 ? 0 : t < 74 ? 0.95 : 0.5 * (1 - smooth(76, 82, t)))
  }
  /** из окна кареты: смотрим на восток, где поставили парадные избы */
  ride (t) {
    const { app, y } = this; const { camera } = app; const p = lane(y); const s = sway(t); const h = app.land.height(p.x, -p.y); const r = V(p.fx, 0, -p.fy); const out = V(-r.z, 0, r.x).multiplyScalar(-1); if (out.x < 0) out.negate(); const up = V(0, 1, 0).addScaledVector(r, s.pitch).addScaledVector(out, s.roll).normalize(); const right = r.clone().addScaledVector(up, -r.dot(up)).normalize()
    const seat = V(p.x, h + 1.86 + s.up, -p.y); const eye = seat.clone().add(V(0, 0.010 * Math.sin(t * 12.1 + 1), 0)).addScaledVector(right, 0.012 * Math.sin(t * 3.7)); camera.position.copy(eye); camera.up.copy(up); camera.lookAt(eye.clone().addScaledVector(out, 10).addScaledVector(right, -0.22).addScaledVector(up, -0.25)); camera.updateMatrixWorld(); app.rig.pos.copy(eye)
    this.salon.set(seat.clone().addScaledVector(out, NEAR), right, up, t, smooth(36.5, 38.1, t), (74 - y) * 1.0463, 1); return this.at = eye.clone().addScaledVector(out, 10)
  }

  // ---------------------------------------------------------------- конец
  /** seen: досмотрели, побелка смыта и такой остаётся. Пропустили: деревня парадная, как была */
  end (seen) {
    const { app } = this; app.zvuk?.scene(null); if (!seen) app.chant?.('out', 1.5); app.view.empty = this.empty || false; if (this.saved) { for (const [k, v] of Object.entries(this.saved)) { const to = U[k].value; if (Array.isArray(v)) v.forEach((q, i) => to[i].copy(q)); else if (v?.copy && !v.isTexture && to?.copy) to.copy(v); else U[k].value = v } app.chas.was = ''; app.chas.wear(this.film); U.uMurk.value = this.film.over; app.view.heaven() }
    if (seen) { PARAD.uParad.value.set(0, 0.72, 1, 1); PARAD.uLiven.value.set(0, 0.65); this.wet.value.set(0, 0.72, 0, 1) } else { PARAD.uParad.value.set(1, 0, 0, 0); PARAD.uLiven.value.set(0, 0); this.wet.value.set(0, 0, 0, 0); this.serve(false); this.flock(0, false) } PARAD.uSled.value.z = 0; this.gone(); app.view.casters?.spent()      // облегчённая деревня нужна была только для теней фильма
  }
  gone () { const { scene } = this.app; scene.remove(...this.meshes); for (const q of [this.car, this.dust, this.salon, this.liven, this.sun, this.teni]) q?.gone(); for (const m of this.shades) m.material.dispose(); this.teni = null }
}

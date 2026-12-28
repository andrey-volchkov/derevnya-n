// Камера: свободная, но с границами. Внутри черты вокруг деревни можно всё, наружу, под землю, в воду, сквозь стены и кроны нельзя.
import * as T from 'three'

const LOW = 1.5; const HIGH = 72; const NEAR = 3.4; const FAR = 190; const CELL = 16; const APART = 3      // к людям ближе трёх метров не подходим: лица у них только намечены
const clamp = T.MathUtils.clamp; const ease = t => t * t * t * (t * (t * 6 - 15) + 10)

// Точки с лучшими видами, одни и те же во всех эпохах. Первые пять предложила «Деревня» (camera.json), «Через пруд» сдвинута на 19 метров, чтобы ивы не закрывали деревню. «С высоты» и «Усадьбу» добавил «Движок». Координаты карты: x на восток, y на север.
// spare: кнопки у места нет, Андрей оставил пять (24 декабря 2026); для снимков, проверок и ссылки ?t= оно живо.
// h: высота над землёй, az: куда смотрим от севера по часовой, pitch: наклон, far: на каком расстоянии точка, вокруг которой крутимся. Вместо них можно to и rise: место, на которое смотрим, и высота над землёй.
export const POINTS = {
  prud: { name: 'Пруд', at: [-6, -165], h: 15, az: 17, pitch: -6.5, far: 125 },
  dvor: { name: 'Двор у избы', at: [18.5, -32], z: 13.2, az: -25, pitch: -9.3, far: 32 },
  doroga: { spare: true, name: 'Большая дорога', at: [74, -112], h: 3.4, az: 1, pitch: -2.5, far: 46 },
  dub: { spare: true, name: 'Старый дуб', at: [-29.5, 8], h: 4.5, az: 50, pitch: 2, far: 18 },
  holm: { name: 'Церковный холм', at: [-15, 88], h: 13, az: 157, pitch: -12, far: 62 },
  usadba: { name: 'Усадьба', at: [-29, 162], z: 21.8, az: -42, pitch: -1.5, far: 46 },
  stol: { spare: true, name: 'Стол у барского дома', at: [-51.9, 169.3], h: 1.7, az: -27, pitch: -14, far: 3.3 },
  lavochka: { spare: true, name: 'Бабушка у воды', at: [4, -124.1], h: 1.5, az: -34, pitch: -8, far: 6 },
  verh: { name: 'С высоты', at: [-60, -116], z: 60, az: 30, pitch: -20, far: 140 }
}

export class Rig {
  constructor (camera, land, scene, crop = 0) {
    this.cam = camera; this.crop = crop; this.pos = new T.Vector3(); this.tx = 0; this.tz = 0; this.th = 2; this.goal = { yaw: 0, pitch: 0.3, dist: 30, tx: 0, tz: 0, th: 2 }; this.yaw = 0; this.pitch = 0.3; this.dist = 30
    this.t = new T.Vector3(); this.keys = new Set(); this.glide = null; this.free_ = 0; this.settle(land, scene)
  }
  // own: точки обзора этого года, если они у него свои (points в years.js)
  /** деревня другого года: своя земля, свои стены и деревья */
  settle (land, scene) { this.land = land; this.folk = []; this.men = []; this.side_ = 0; this.edge = scene.edge.map(([x, y]) => [x, -y]); this.solids(scene) }

  // ---------------------------------------------------------------- куда нельзя
  solids ({ boxes, trees, kinds, fence }) {
    this.whole = null; this.cells = new Map(); const put = this.block = (o, x, z, r) => { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const k = i * 4096 + j; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(o) } }
    // дом: стены и двускатная крыша; колодец, верстовой столб и стога проще
    for (const [kind, x, y, z0, z1, hx, hy, a] of boxes) { const flat = !/izba|barn|shed|manor|church/.test(kind); put({ t: 0, x, z: -y, y0: z0, y1: z1 + 0.3, u: hx, v: hy, c: Math.cos(a), s: Math.sin(a), flat, wall: z0 + (z1 - z0) * (flat ? 1 : 0.45) }, x, -y, Math.hypot(hx, hy) + 5) }
    for (const [name, list] of Object.entries(trees)) { const o = kinds[name].oval; const trunk = /oak/.test(name) ? 0.75 : 0.45; for (const [x, y, z, s, rz] of list) { const c = Math.cos(rz); const n = Math.sin(rz); const cx = x + (o[0] * c + o[2] * n) * s; const cz = -y + (o[2] * c - o[0] * n) * s; put({ t: 1, x: cx, z: cz, y: z + o[1] * s, r: o[3] * s * 0.92 + 0.5, k: o[4] * s * 0.92 + 0.5 }, cx, cz, o[3] * s + 5); put({ t: 2, x, z: -y, r: trunk * s + 0.5, y1: z + o[1] * s }, x, -y, 4) } }
    for (const [x, y, , rz, , len] of fence) put({ t: 3, x, z: -y, x1: x + len * Math.cos(rz), z1: -y - len * Math.sin(rz) }, x, -y, len + 2)
  }

  near (x, z) { return this.cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || [] }

  // расстояние до ближайшей преграды; меньше нуля: внутри
  sdf (x, y, z) {
    let d = 1e9
    for (const o of this.near(x, z)) {
      let q
      if (o.t === 0) { const dx = x - o.x; const dz = -(z - o.z); const u = Math.abs(dx * o.c + dz * o.s) - o.u; const v = Math.abs(-dx * o.s + dz * o.c) - o.v; const w = y - o.y1; if (o.flat) q = Math.max(u, v, w); else { const slope = (o.y1 - o.wall) / o.v; const n = 1 / Math.hypot(1, slope); q = Math.max(u, v, ((v + o.v) * slope + (y - o.y1)) * n) } if (q > 0) q = Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) || q; q -= 0.8 } else if (o.t === 1) { const a = Math.hypot(x - o.x, z - o.z) / o.r; const b = (y - o.y) / o.k; q = (Math.hypot(a, b) - 1) * Math.min(o.r, o.k) } else if (o.t === 2) { const a = Math.hypot(x - o.x, z - o.z) - o.r; const c = y - o.y1; q = a > 0 && c > 0 ? Math.hypot(a, c) : Math.max(a, c) } else continue
      if (q < d) d = q
    }
    for (const { at } of this.men) d = Math.min(d, Math.hypot(x - at.x, y - clamp(y, at.y, at.y + 1.5), z - at.z) - APART)
    return d
  }

  // ниже нельзя: земля, вода, а над плетнём и рожью чуть выше
  floor (x, z) {
    let up = 0; for (const f of this.near(x, z)) if (f.t === 3) { const ax = f.x1 - f.x; const az = f.z1 - f.z; const k = clamp(((x - f.x) * ax + (z - f.z) * az) / (ax * ax + az * az), 0, 1); const d = Math.hypot(x - f.x - ax * k, z - f.z - az * k); if (d < 1.4) up = Math.max(up, 1 - d / 1.4) }
    return Math.max(this.land.height(x, z), this.land.water) + LOW + this.crop + 0.75 * Math.min(1, up * 1.8)
  }
  top (x, z) { return Math.max(this.land.height(x, z), this.land.water) + HIGH + this.free_ }

  // черта вокруг деревни выпуклая: отодвигаем точку внутрь от каждой стороны, за которую она вышла
  fence (p, gap = 0) {
    const E = this.edge; let moved = false; for (let turn = 0; turn < 3; turn++) { let hit = false; for (let i = 0; i < E.length; i++) { const a = E[i]; const b = E[(i + 1) % E.length]; const ex = b[0] - a[0]; const ez = b[1] - a[1]; const l = Math.hypot(ex, ez); if (l < 0.01) continue; const d = ((p.x - a[0]) * ez - (p.z - a[1]) * ex) / l * this.side + gap; if (d > 1e-4) { p.x -= ez / l * this.side * d; p.z += ex / l * this.side * d; hit = moved = true } } if (!hit) break } return moved
  }
  get side () { if (!this.side_) { const E = this.edge; let s = 0; for (let i = 0; i < E.length; i++) { const a = E[i]; const b = E[(i + 1) % E.length]; s += a[0] * b[1] - b[0] * a[1] } this.side_ = s > 0 ? 1 : -1 } return this.side_ }

  solve (p) {
    const e = 0.02
    for (let k = 0; k < 8; k++) {
      const s = this.sdf(p.x, p.y, p.z); let moved = false
      if (s < 0) { const gx = this.sdf(p.x + e, p.y, p.z) - this.sdf(p.x - e, p.y, p.z); const gy = this.sdf(p.x, p.y + e, p.z) - this.sdf(p.x, p.y - e, p.z); const gz = this.sdf(p.x, p.y, p.z + e) - this.sdf(p.x, p.y, p.z - e); const l = Math.hypot(gx, gy, gz) || 1; const m = (0.004 - s) / l; p.x += gx * m; p.y += gy * m; p.z += gz * m; moved = true }
      if (this.fence(p)) moved = true; const f = this.floor(p.x, p.z); if (p.y < f) { p.y = f; moved = true } const t = this.top(p.x, p.z); if (p.y > t) { p.y = t; moved = true }
      if (!moved) return true
    }
    return this.free(p)
  }

  free (p) { const q = p.clone(); return this.sdf(p.x, p.y, p.z) > -0.05 && (!this.fence(q) || q.distanceTo(p) < 0.03) && p.y > this.floor(p.x, p.z) - 0.03 && p.y < this.top(p.x, p.z) + 0.03 }

  /** препятствия, которые появились по ходу рассказа: [x, y, низ, верх, полуширины, поворот]; [] убрать */
  extra (boxes) { for (const [k, L] of this.cells) this.cells.set(k, L.filter(o => !o.extra)); for (const [x, y, y0, y1, u, v, a] of boxes) this.block({ t: 0, x, z: -y, y0, y1, u, v, c: Math.cos(a), s: Math.sin(a), flat: true, wall: y1, extra: true }, x, -y, Math.hypot(u, v) + 5) }

  /** чего больше нет: вырубленная роща камере не мешает. null: всё вернуть */
  without (gone) { this.whole ??= this.cells; this.cells = gone ? new Map([...this.whole].map(([k, L]) => [k, L.filter(o => !gone(o))])) : this.whole }

  // идём мелкими шагами: так камера скользит вдоль стены, а не проскакивает сквозь неё
  walk (to, reach) {
    const p = this.pos; const was = p.clone(); if (this.men.length && this.sdf(p.x, p.y, p.z) < -0.01 && !this.solve(p)) p.copy(was)      // человек подошёл сам: отступаем
    const d = new T.Vector3(); const st = clamp(reach / 60, 0.25, 0.7); const n = Math.min(160, Math.ceil(reach / st))
    for (let i = 0; i < n; i++) { d.subVectors(to, p); const l = d.length(); if (l < 0.004) break; was.copy(p); p.addScaledVector(d, Math.min(1, st / l)); if (!this.solve(p)) { p.copy(was); break } if (p.distanceTo(was) < 0.002) break }
  }

  // ---------------------------------------------------------------- состояние
  target () { return this.t.set(this.tx, this.land.height(this.tx, this.tz) + this.th, this.tz) }
  take () { const v = this.pos.clone().sub(this.target()); let l = v.length(); if (l < 0.5) { v.set(0, 0.2, 1); l = 1 } this.dist = l; this.pitch = Math.asin(clamp(v.y / l, -1, 1)); this.yaw = Math.atan2(v.x, v.z) }
  sync () { Object.assign(this.goal, { yaw: this.yaw, pitch: this.pitch, dist: this.dist, tx: this.tx, tz: this.tz, th: this.th }) }
  put (p, t) { this.pos.copy(p); this.tx = t.x; this.tz = t.z; this.th = t.y - this.land.height(t.x, t.z); this.take(); this.sync(); this.aim() }
  spot (key) { const q = this.own?.[key] || POINTS[key]; const [x, y] = q.at; const p = new T.Vector3(x, q.z ?? this.land.height(x, -y) + q.h, -y); if (q.to) return [p, new T.Vector3(q.to[0], this.land.height(q.to[0], -q.to[1]) + q.rise, -q.to[1])]; const a = q.az * Math.PI / 180; const e = q.pitch * Math.PI / 180; return [p, p.clone().add(new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(q.far))] }
  jump (key) { this.glide = null; const [p, t] = this.spot(key); this.solve(p); this.put(p, t) }

  // плавный переезд к точке обзора или в любое место карты: дугой над крышами, высоту дуги подбираем так, чтобы ничего не задеть
  go (key, calm = false) { this.ride(...this.spot(key), calm, key) }
  fly ([x, y, z], [u, v, w], { calm = false, long = 6.5 } = {}) { this.ride(new T.Vector3(x, z, -y), new T.Vector3(u, w, -v), calm, null, long) }
  ride (p1, t1, calm, key = null, long = 6.5) {
    this.solve(p1); const p0 = this.pos.clone(); const t0 = this.target().clone(); if (calm) { this.put(p1, t1); return }
    const p = new T.Vector3(); let arc = 0; const at = k => { const e = ease(k); p.lerpVectors(p0, p1, e); p.y += arc * 4 * e * (1 - e); return p }
    for (; arc < 48; arc += 1.5) { let ok = true; for (let i = 2; i < 200 && ok; i++) { at(i / 200); ok = this.sdf(p.x, p.y, p.z) > (i < 24 || i > 176 ? 0 : 0.12) && p.y > this.floor(p.x, p.z) - 0.05 } if (ok) break }
    this.glide = { t: 0, len: clamp(1.4 + p0.distanceTo(p1) / 42, 1.6, long), at, t0, t1, key, fast: p0.distanceTo(p1) }
  }

  aim () { this.cam.position.copy(this.pos); this.cam.up.set(0, 1, 0); this.cam.lookAt(this.target()); this.cam.updateMatrixWorld() }
  stop () { if (this.glide) { this.glide = null; this.free_ = Math.max(0, this.pos.y - this.land.height(this.pos.x, this.pos.z) - HIGH); this.take(); this.sync() } }

  // ---------------------------------------------------------------- что делает зритель. lock: камеру ведёт фильм года (kino.js), рука её не трогает
  turn (dx, dy) { if (this.lock) return; this.stop(); const g = this.goal; g.yaw -= dx * 0.0052; g.pitch = clamp(g.pitch + dy * 0.0042, -0.22, 1.35) }
  zoom (k) { if (this.lock) return; this.stop(); const g = this.goal; const d = g.dist * k; if (d < NEAR && k < 1) this.pan(0, (NEAR - d) * 1.4); g.dist = clamp(d, NEAR, FAR) }
  pan (right, ahead) { if (this.lock) return; this.stop(); const g = this.goal; const s = Math.sin(this.yaw); const c = Math.cos(this.yaw); const p = { x: g.tx + right * c - ahead * s, z: g.tz - right * s - ahead * c }; this.fence(p, 6); g.tx = p.x; g.tz = p.z }

  update (dt) {
    if (this.folk.length) this.men = this.folk.filter(m => !m.gone && Math.abs(m.at.x - this.pos.x) < 14 && Math.abs(m.at.z - this.pos.z) < 14)
    this.free_ = Math.max(0, this.free_ - dt * 9)
    if (this.glide) {
      // точка едет по дуге, а камера идёт за ней теми же мелкими шагами, поэтому и в переезде ничего не задевает
      const g = this.glide; g.t += dt / g.len; const k = Math.min(g.t, 1); const to = g.at(k).clone(); this.free_ = 60; this.walk(to, Math.max(dt * (30 + g.fast * 0.9), 0.25)); const t = g.t0.clone().lerp(g.t1, ease(k)); this.tx = t.x; this.tz = t.z; this.th = t.y - this.land.height(t.x, t.z)
      if (k === 1 && (this.pos.distanceTo(to) < 0.04 || g.t > 1.6)) { this.glide = null; this.take(); this.sync(); this.free_ = Math.max(0, this.pos.y - this.land.height(this.pos.x, this.pos.z) - HIGH) } this.aim(); return
    }
    const K = this.keys; if (K.size) { const v = dt * clamp(this.dist * 0.5, 4, 42); const r = (K.has('right') ? 1 : 0) - (K.has('left') ? 1 : 0); const a = (K.has('up') ? 1 : 0) - (K.has('down') ? 1 : 0); if (r || a) this.pan(r * v, a * v); if (K.has('in')) this.zoom(1 - dt * 1.4); if (K.has('out')) this.zoom(1 + dt * 1.4) }
    const g = this.goal; const k = 1 - Math.exp(-dt * 11); this.yaw += (g.yaw - this.yaw) * k; this.pitch += (g.pitch - this.pitch) * k; this.dist += (g.dist - this.dist) * k; this.tx += (g.tx - this.tx) * k; this.tz += (g.tz - this.tz) * k; this.th += (g.th - this.th) * k
    const c = Math.cos(this.pitch); const to = this.target().clone().add(new T.Vector3(Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c).multiplyScalar(this.dist)); this.walk(to, Math.max(dt * Math.max(60, this.dist * 2.5), 0.25))
    if (this.pos.distanceTo(to) > 0.03) { // упёрлись: запоминаем, где стоим на самом деле, чтобы движение не копилось за стеной
      const y = this.yaw; const pi = this.pitch; const di = this.dist; this.take(); const turnBy = Math.atan2(Math.sin(this.yaw - y), Math.cos(this.yaw - y)); this.yaw = y + turnBy; g.yaw += turnBy; g.pitch += this.pitch - pi; g.dist = clamp(g.dist + this.dist - di, NEAR * 0.5, FAR)
    }
    this.aim()
  }

  // ---------------------------------------------------------------- мышь, пальцы, клавиши
  listen (el, onTouch) {
    const pts = new Map(); let mode = ''
    const mid = () => { const a = [...pts.values()]; return a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) } : { ...a[0], d: 0 } }
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); mode = e.button === 2 || e.button === 1 || e.shiftKey ? 'pan' : 'turn'; el.classList.add('held'); onTouch(); e.preventDefault() })
    el.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; const a = mid(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const b = mid(); const dx = b.x - a.x; const dy = b.y - a.y; const m = this.dist * 1.45 * Math.tan(this.cam.fov * Math.PI / 360) / innerHeight * 2
      if (pts.size > 1) { if (a.d > 0) this.zoom(clamp(a.d / Math.max(b.d, 1), 0.8, 1.25)); this.pan(-dx * m, dy * m) } else if (mode === 'pan') this.pan(-dx * m, dy * m); else this.turn(dx, dy)
    })
    const up = e => { pts.delete(e.pointerId); if (!pts.size) el.classList.remove('held') }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault())
    el.addEventListener('wheel', e => { e.preventDefault(); onTouch(); const d = clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -160, 160); this.zoom(Math.exp(d * 0.0016)) }, { passive: false })
    const names = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Equal: 'in', NumpadAdd: 'in', Minus: 'out', NumpadSubtract: 'out' }
    addEventListener('keydown', e => { const n = names[e.code]; if (!n || e.ctrlKey || e.metaKey || e.altKey) return; if (e.target.closest && e.target.closest('input, textarea')) return; this.keys.add(n); onTouch(); e.preventDefault() }); addEventListener('keyup', e => { this.keys.delete(names[e.code]) }); addEventListener('blur', () => this.keys.clear())
  }
}

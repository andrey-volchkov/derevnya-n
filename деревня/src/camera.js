// Камера: показывает готовые кадры (kadry.js). Стоит на месте, медленно плывёт, зритель может чуть оглядеться и приблизить картину объективом, но с места не сходит. Так решено 28 декабря 2026: в свободном полёте в кадр попадало то, на что вблизи смотреть нельзя.
// Переезды (ride) идут по дуге и ничего не задевают: под землю, в воду, сквозь стены и кроны камера не проходит.
import * as T from 'three'

const LOW = 1.5; const HIGH = 72; const CELL = 16
const ROUND = 17 * Math.PI / 180; const UP = 8 * Math.PI / 180; const LOUPE = 1.9; const HOME = 7      // насколько можно повернуть голову вбок и вверх-вниз, во сколько раз приблизить, через сколько секунд взгляд сам возвращается к кадру
const clamp = T.MathUtils.clamp; const soft = (x, l) => l * Math.tanh(x / l); const ease = t => t * t * t * (t * (t * 6 - 15) + 10)

// Точки с лучшими видами, одни и те же во всех эпохах. Первые пять предложила «Деревня» (camera.json), «Через пруд» сдвинута на 19 метров, чтобы ивы не закрывали деревню. «С высоты» и «Усадьбу» добавил «Движок». Координаты карты: x на восток, y на север.
// spare: кнопки у места нет, Андрей оставил пять (24 декабря 2026); для снимков, проверок и ссылки ?t= оно живо.
// h: высота над землёй, az: куда смотрим от севера по часовой, pitch: наклон, far: на каком расстоянии точка, вокруг которой крутимся. Вместо них можно to и rise: место, на которое смотрим, и высота над землёй. move: куда камера плывёт, метры [вправо, вверх, вперёд], sec: за сколько секунд; look: насколько можно оглянуться влево и вправо, градусы; svoy: кадр, который у каждого года свой.
export const POINTS = {
  prud: { name: 'Пруд', at: [-6, -165], h: 15, az: 17, pitch: -6.5, far: 125 },
  dvor: { name: 'Двор у избы', at: [18.5, -32], z: 13.2, az: -25, pitch: -9.3, far: 32 },
  doroga: { spare: true, name: 'Большая дорога', at: [74, -112], h: 3.4, az: 1, pitch: -2.5, far: 46 },
  dub: { spare: true, name: 'Старый дуб', at: [-29.5, 8], h: 4.5, az: 50, pitch: 2, far: 18 },
  holm: { name: 'Церковный холм', at: [-15, 88], h: 13, az: 157, pitch: -12, far: 62 },
  usadba: { name: 'Усадьба', at: [-29, 162], z: 21.8, az: -42, pitch: -1.5, far: 46 },
  stol: { spare: true, name: 'Стол у барского дома', at: [-51.9, 169.3], h: 1.7, az: -27, pitch: -14, far: 3.3 },
  lavochka: { spare: true, name: 'Бабушка у воды', at: [4, -124.1], h: 1.5, az: -34, pitch: -8, far: 6 },
  verh: { name: 'С высоты', at: [-60, -116], z: 60, az: 30, pitch: -20, far: 140 },
  svoy: { spare: true, name: 'Кадр года', at: [74, -112], h: 3.4, az: 1, pitch: -2.5, far: 46 }
}

export class Rig {
  constructor (camera, land, scene, crop = 0) {
    this.cam = camera; this.crop = crop; this.pos = new T.Vector3(); this.tx = 0; this.tz = 0; this.th = 2; this.base = null
    this.t = new T.Vector3(); this.glide = null; this.free_ = 0; this.gaze = { x: 0, y: 0, tx: 0, ty: 0, mx: 0, my: 0 }; this.loupe = this.near_ = 1; this.idle = 0; this.zoomed = () => {}; this.settle(land, scene)
  }
  // own: точки обзора этого года, если они у него свои (points в years.js)
  /** деревня другого года: своя земля, свои стены и деревья */
  settle (land, scene) { this.land = land; this.side_ = 0; this.edge = scene.edge.map(([x, y]) => [x, -y]); this.solids(scene) }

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
    const p = this.pos; const was = p.clone(); const d = new T.Vector3(); const st = clamp(reach / 60, 0.25, 0.7); const n = Math.min(160, Math.ceil(reach / st))
    for (let i = 0; i < n; i++) { d.subVectors(to, p); const l = d.length(); if (l < 0.004) break; was.copy(p); p.addScaledVector(d, Math.min(1, st / l)); if (!this.solve(p)) { p.copy(was); break } if (p.distanceTo(was) < 0.002) break }
  }

  // ---------------------------------------------------------------- состояние
  target () { return this.t.set(this.tx, this.land.height(this.tx, this.tz) + this.th, this.tz) }
  /** встать здесь и смотреть туда: отсюда камера и поплывёт. o: move, sec, look, near (во сколько раз ближе обычного объектив), как у точек обзора */
  put (p, t, o = {}) { this.pos.copy(p); this.tx = t.x; this.tz = t.z; this.th = t.y - this.land.height(t.x, t.z); this.hold(o); this.look_(0); this.loupe = this.near_ = this.base.near; this.zoomed(); this.aim() }
  look_ (x) { Object.assign(this.gaze, { x, y: x, tx: x, ty: x }) }
  /** новый кадр начинается с того места, где камера стоит. Куда плыть, если не сказано: вбок и чуть вперёд, тем больше, чем дальше то, на что смотрим. Упёрлась бы в стену: плывёт меньше */
  hold ({ move, sec = 34, look, near = 1 } = {}) {
    const p = this.pos.clone(); const t = this.target().clone(); const d = t.clone().sub(p); const far = d.length() || 1; d.normalize(); const side = new T.Vector3(-d.z, 0, d.x).normalize(); const [r, u, a] = move || [clamp(far * 0.016, 0.35, 3), 0, clamp(far * 0.008, 0.15, 2)]
    const way = side.multiplyScalar(r).addScaledVector(d, a); way.y = move ? way.y + u : 0; const clear = k => { for (let i = 1; i < 9; i++) { const q = p.clone().addScaledVector(way, k * i / 8); if (this.sdf(q.x, q.y, q.z) < 0 || q.y < Math.max(this.land.height(q.x, q.z), this.land.water) + 0.4) return false } return true }; let k = 1; if (!move) while (k > 0.1 && !clear(k)) k *= 0.6
    this.base = { p, t, way: way.multiplyScalar(k > 0.1 ? k : 0), sec, look: look ? look.map(q => q * Math.PI / 180) : [ROUND, ROUND], near }; this.w = 0
  }
  spot (key) { const q = this.own?.[key] || POINTS[key]; const [x, y] = q.at; const p = new T.Vector3(x, q.z ?? this.land.height(x, -y) + q.h, -y); if (q.to) return [p, new T.Vector3(q.to[0], this.land.height(q.to[0], -q.to[1]) + q.rise, -q.to[1])]; const a = q.az * Math.PI / 180; const e = q.pitch * Math.PI / 180; return [p, p.clone().add(new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(q.far))] }
  note (key) { return this.own?.[key] || POINTS[key] }
  jump (key) { this.glide = null; const [p, t] = this.spot(key); if (!this.own?.[key]) this.solve(p); this.put(p, t, this.note(key)) }

  // плавный переезд в любое место карты: дугой над крышами, высоту дуги подбираем так, чтобы ничего не задеть
    fly ([x, y, z], [u, v, w], { calm = false, long = 6.5, ...how } = {}) { this.ride(new T.Vector3(x, z, -y), new T.Vector3(u, w, -v), calm, null, long, how) }
  // how, чтобы подъёмы к вопросу были разными: swing: на сколько метров дуга уходит вбок, влево по ходу плюс; hold: какую долю пути взгляд ещё держится за прежнее место; crane: 0 ровная дуга, 1 сначала почти отвесно вверх, потом в сторону
  ride (p1, t1, calm, key = null, long = 6.5, { swing = 0, hold = 0, crane = 0 } = {}) {
    this.solve(p1); const p0 = this.pos.clone(); const t0 = this.target().clone(); if (calm) { this.put(p1, t1); return }
    // у самого начала и конца можно стоять впритык к камышу или ветке, как сам кадр: иначе дуга зря уходит под облака
    const near = [p0, p1].map(q => Math.min(0, this.sdf(q.x, q.y, q.z), q.y - this.floor(q.x, q.z)) - 0.05); const room = (q, i) => q.distanceTo(p0) < 3 ? near[0] : q.distanceTo(p1) < 3 ? near[1] : i < 24 || i > 176 ? 0 : 0.12
    const side = new T.Vector3(p1.z - p0.z, 0, p0.x - p1.x).normalize().multiplyScalar(swing); const p = new T.Vector3(); let arc = 0; const at = k => { const e = ease(k); const y = e + (ease(Math.min(1, k * 1.45)) - e) * crane; const f = e + (ease(Math.max(0, k * 1.4 - 0.4)) - e) * crane; p.lerpVectors(p0, p1, f).addScaledVector(side, Math.sin(Math.PI * f)); p.y = p0.y + (p1.y - p0.y) * y + arc * 4 * e * (1 - e); return p }
    for (; arc < 48; arc += 1.5) { let ok = true; for (let i = 2; i < 200 && ok; i++) { at(i / 200); const r = room(p, i); ok = this.sdf(p.x, p.y, p.z) > r && p.y > this.floor(p.x, p.z) + Math.min(r, -0.05) } if (ok) break }
    this.glide = { t: 0, hold, len: clamp(1.4 + p0.distanceTo(p1) / 42, 1.6, long), at, t0, t1, key, fast: p0.distanceTo(p1) }
  }

  aim () { const { x, y } = this.gaze; const d = this.target().clone().sub(this.pos).normalize(); const yaw = Math.atan2(d.x, d.z) - x; const e = clamp(Math.asin(clamp(d.y, -1, 1)) - y, -1.35, 1.35); this.cam.position.copy(this.pos); this.cam.up.set(0, 1, 0); this.cam.lookAt(this.pos.x + Math.sin(yaw) * Math.cos(e), this.pos.y + Math.sin(e), this.pos.z + Math.cos(yaw) * Math.cos(e)); this.cam.updateMatrixWorld() }

  // ---------------------------------------------------------------- что делает зритель: чуть повернуть голову и приблизить. lock: камеру ведёт фильм года (kino.js), рука её не трогает
  turn (dx, dy) { if (this.lock || this.glide) return; const g = this.gaze; const k = this.cam.fov * Math.PI / 180 / innerHeight; const [l, r] = this.base?.look || [ROUND, ROUND]; g.tx = clamp(g.tx - dx * k, -l * 1.7, r * 1.7); g.ty = clamp(g.ty - dy * k, -UP * 1.7, UP * 1.7); this.idle = 0 }
  zoom (k) { if (this.lock || this.glide) return; const n = this.base?.near || 1; this.near_ = clamp(this.near_ / k, n, n * LOUPE); this.idle = 0 }
  /** камеру ведёт кто-то другой: взгляд и объектив понемногу становятся на место */
  rest (dt) { this.idle = 0; if (this.loupe === 1 && this.near_ === 1) return; this.near_ = 1; this.lens(dt, 3) }
  lens (dt, fast) { if (this.loupe === this.near_) return; this.loupe += (this.near_ - this.loupe) * (1 - Math.exp(-dt * fast)); if (Math.abs(this.loupe - this.near_) < 0.001) this.loupe = this.near_; this.zoomed() }

  update (dt) {
    this.free_ = Math.max(0, this.free_ - dt * 9); this.lens(dt, 5); const g = this.gaze
    if (this.glide) {
      // точка едет по дуге, а камера идёт за ней теми же мелкими шагами, поэтому и в переезде ничего не задевает
      const q = this.glide; q.t += dt / q.len; const k = Math.min(q.t, 1); const to = q.at(k).clone(); this.free_ = 60; this.walk(to, Math.max(dt * (30 + q.fast * 0.9), 0.25)); const t = q.t0.clone().lerp(q.t1, ease(Math.max(0, (k - q.hold) / (1 - q.hold)))); this.tx = t.x; this.tz = t.z; this.th = t.y - this.land.height(t.x, t.z); this.near_ = 1; const f = Math.exp(-dt * 3); g.x *= f; g.y *= f; g.tx = g.x; g.ty = g.y
      if (k === 1 && (this.pos.distanceTo(to) < 0.04 || q.t > 1.6)) { this.glide = null; this.hold(q.key ? this.note(q.key) : {}); this.free_ = Math.max(0, this.pos.y - this.land.height(this.pos.x, this.pos.z) - HIGH) } this.aim(); return
    }
    const b = this.base; if (!b) return; this.idle += dt; if (this.held) this.idle = 0; if (this.idle > HOME) { const f = Math.exp(-dt * 0.35); g.tx *= f; g.ty *= f; this.near_ = this.base.near + (this.near_ - this.base.near) * f }
    // туда и обратно по одной линии: трогается и останавливается плавно. Взгляд держится того же места, поэтому ближнее едет мимо дальнего
    if (!this.still) this.w += dt / b.sec; const s = (1 - Math.cos(Math.PI * this.w)) / 2; this.pos.copy(b.p).addScaledVector(b.way, s); this.tx = b.t.x; this.tz = b.t.z; this.th = b.t.y - this.land.height(b.t.x, b.t.z)
    const [l, r] = b.look; const k = 1 - Math.exp(-dt * (this.held ? 9 : 2.6)); const f = 1 / this.loupe; g.x += (soft(g.tx, g.tx < 0 ? l : r) + g.mx * 0.030 * f - g.x) * k; g.y += (soft(g.ty, UP) + g.my * 0.016 * f - g.y) * k; this.aim()
  }

  // ---------------------------------------------------------------- мышь и пальцы. Клавиши в ui.js: стрелки меняют кадр
  listen (el, onTouch) {
    const pts = new Map(); const mid = () => { const a = [...pts.values()]; return a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) } : { ...a[0], d: 0 } }
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.held = true; el.classList.add('held'); onTouch(); e.preventDefault() })
    el.addEventListener('pointermove', e => {
      const g = this.gaze; if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse' && !this.still) { g.mx = e.clientX / innerWidth * 2 - 1; g.my = e.clientY / innerHeight * 2 - 1 } return }
      const a = mid(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const b = mid(); if (pts.size > 1 && a.d > 0) this.zoom(clamp(a.d / Math.max(b.d, 1), 0.8, 1.25)); this.turn(b.x - a.x, b.y - a.y)
    })
    const up = e => { pts.delete(e.pointerId); if (!pts.size) { this.held = false; el.classList.remove('held') } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', () => { if (!pts.size) this.gaze.mx = this.gaze.my = 0 }); el.addEventListener('contextmenu', e => e.preventDefault())
    el.addEventListener('wheel', e => { e.preventDefault(); onTouch(); const d = clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -160, 160); this.zoom(Math.exp(d * 0.0011)) }, { passive: false })
  }
}

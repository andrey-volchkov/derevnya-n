// Камера: свободная, но с границами. Внутри круга можно всё, наружу, под землю, сквозь стены и вплотную к грубым местам нельзя.
import * as T from 'three'
import { CX, CY } from './core.js'

const ZX = -1; const ZZ = -5; const ZR = 43            // круг, за который камера не выходит
const TR = 33                                          // а точка, вокруг которой крутимся, держится ближе к двору
const LOW = 1.5; const HIGH = 22; const NEAR = 3.4; const FAR = 60
const clamp = T.MathUtils.clamp; const ease = t => t * t * t * (t * (t * 6 - 15) + 10)

// Точки с лучшими видами. Координаты исходной сцены: x вправо, y на север, z вверх. p: камера, t: куда смотрит.
export const POINTS = {
  road: { name: 'Дорога', p: [18.5, -32, 13.2], t: [4.94, -2.92, 7.94] },
  yard: { name: 'Двор у избы', p: [11.5, -14.5, 3.2], t: [0.8, 0, 2.5] },
  oak: { name: 'Старый дуб', p: [-32, 25, 8.6], t: [-8, 8.5, 3.8] }
}
const v3 = a => new T.Vector3(a[0], a[2], -a[1])

export class Rig {
  constructor (camera, land, rows, plants) {
    this.cam = camera; this.land = land; this.pos = new T.Vector3(); this.tx = 0; this.tz = 0; this.th = 2; this.goal = { yaw: 0, pitch: 0.3, dist: 30, tx: 0, tz: 0, th: 2 }; this.yaw = 0; this.pitch = 0.3; this.dist = 30
    this.t = new T.Vector3(); this.keys = new Set(); this.glide = null; this.top = HIGH; this.solids(rows, plants); this.fields()
  }

  // ---------------------------------------------------------------- куда нельзя
  solids (rows, plants) {
    this.balls = []; this.posts = []; this.fences = []; this.crowns = []; const H = r => r.z
    // крона дерева: овал по настоящим листьям, с запасом
    const oval = name => { const a = plants.arr(name + '.lc'); const k = plants.head[name + '.leaf'].ps / 32767; const q = [[], [], []]; for (let i = 0; i < a.length; i += 3 * 5) for (let j = 0; j < 3; j++) q[j].push(a[i + j] * k); return q.map(v => { v.sort((x, y) => x - y); const lo = v[Math.floor(v.length * 0.001)]; const hi = v[Math.floor(v.length * 0.999)]; return [(lo + hi) / 2, (hi - lo) / 2] }) }; const ovals = {}
    for (const r of rows) {
      const m = r.m; const x = r.x; const z = -r.y; const y = H(r); const s = r.sc || 1
      if (m === 'izba') { this.home = { x, z, y, c: Math.cos(r.rz), s: Math.sin(r.rz) } } else if (/^izba\d/.test(m)) this.posts.push([x, z, y - 3, 10, 12])
      else if (m === 'barn') this.posts.push([x, z, y - 1, 6.6, 7.2]); else if (m === 'barn1') this.posts.push([x, z, y - 3, 6.5, 9.5])
      else if (m === 'stack') this.posts.push([x, z, y - 1, 3.2, 6]); else if (m === 'well') { this.posts.push([x, z, y - 1, 1.7, 3]); this.balls.push([x + 2.6, y + 3, z, 0.9], [x + 2.6, y + 4.4, z, 0.8]) } else if (m === 'cart') this.balls.push([x, y + 0.8, z, 2.9])
      else if (m === 'cross') this.posts.push([x, z, y - 1, 0.9, 4.2]); else if (m === 'hive') this.posts.push([x, z, y - 1, 0.8, 3]); else if (m === 'line') for (const k of [0, 0.5, 1]) this.balls.push([x + 5.2 * k, y + 1.4, z - 1.1 * k, 1.5])
      else if (r.tree) { const o = ovals[m] = ovals[m] || oval(m); const c = Math.cos(r.rz || 0); const n = Math.sin(r.rz || 0); const w = Math.max(o[0][1], o[2][1]) * s; this.crowns.push([x + (o[0][0] * c + o[2][0] * n) * s, y + o[1][0] * s, z + (o[2][0] * c - o[0][0] * n) * s, w + 0.7, o[1][1] * s + 0.7]); this.posts.push([x, z, y - 1, m.startsWith('oak') ? 1.6 : 1, o[1][0] * s]) }
      else if (m === 'sun') this.balls.push([x, y + 1.9 * s, z, 0.8]); else if (m === 'fence') this.fences.push([x, z, x + 1.96 * Math.cos(r.rz), z - 1.96 * Math.sin(r.rz)])
    }
  }

  // хлеба вблизи грубые: над ними и рядом с ними камера идёт выше. Сетка: сколько метров до ближайшего поля
  fields () {
    const [n, st] = this.land.pk.head.crop_grid; const crop = this.land.pk.arr('crop'); const h = n * st / 2; const N = 104; const near = []; this.rye = new Float32Array(N * N).fill(99)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (crop[j * n + i] && crop[j * n + i] < 4) { const x = CX - h + (i + 0.5) * st; const z = -(CY - h + (j + 0.5) * st); if (Math.hypot(x - ZX, z - ZZ) < ZR + 9) near.push([x, z]) }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ZX - 52 + i; const z = ZZ - 52 + j; let d = 99; for (const p of near) { const q = Math.hypot(p[0] - x, p[1] - z); if (q < d) d = q } this.rye[j * N + i] = d }
  }

  field (x, z) { const N = 104; const u = clamp(x - ZX + 52, 0, N - 1.01); const v = clamp(z - ZZ + 52, 0, N - 1.01); const i = Math.floor(u); const j = Math.floor(v); const a = u - i; const b = v - j; const g = this.rye; const k = j * N + i; return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + N] * (1 - a) + g[k + N + 1] * a) * b }

  // то, что торчит из грубых объёмов (журавль, крыльцо, ветки, бельё), закрываем шарами по настоящим точкам предмета
  spikes (geometry, M, gap = 0.9) { const p = geometry.attributes.position; const v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); if (Math.hypot(v.x - ZX, v.z - ZZ) < ZR + 3 && v.y > this.land.height(v.x, v.z) + 0.8 && this.sdf(v.x, v.y, v.z) > -gap * 0.55) this.balls.push([v.x, v.y, v.z, gap]) } }

  // расстояние до ближайшей преграды; меньше нуля: внутри
  sdf (x, y, z) {
    let d = 1e9; const h = this.home; const dx = x - h.x; const dz = -(z - h.z); const u = Math.abs(dx * h.c + dz * h.s); const v = Math.abs(-dx * h.s + dz * h.c); const w = y - h.y
    d = Math.max(u - 6.6, v - 3.6, 0.774 * v + 0.633 * w - 4.24, 0.809 * u + 0.588 * w - 6.69) - 0.9
    for (const b of this.balls) { const q = Math.hypot(x - b[0], y - b[1], z - b[2]) - b[3]; if (q < d) d = q }
    for (const q of this.crowns) { const a = Math.hypot(x - q[0], z - q[2]) / q[3]; const b = (y - q[1]) / q[4]; const l = Math.hypot(a, b); if (l < 3) { const e = (l - 1) * Math.min(q[3], q[4]); if (e < d) d = e } }
    for (const p of this.posts) { const a = Math.hypot(x - p[0], z - p[1]) - p[3]; const c = y - (p[2] + p[4]); const q = a > 0 && c > 0 ? Math.hypot(a, c) : Math.max(a, c); if (q < d) d = q }
    return d
  }

  // ниже нельзя: земля, а над плетнём ещё выше
  floor (x, z) {
    let up = 0; for (const f of this.fences) { const ax = f[2] - f[0]; const az = f[3] - f[1]; const k = clamp(((x - f[0]) * ax + (z - f[1]) * az) / (ax * ax + az * az), 0, 1); const d = Math.hypot(x - f[0] - ax * k, z - f[1] - az * k); if (d < 1.4) up = Math.max(up, 1 - d / 1.4) }
    return this.land.height(x, z) + LOW + 0.75 * Math.min(1, up * 1.8) + 3 * T.MathUtils.smoothstep(9 - this.field(x, z), 0, 7)
  }

  solve (p) {
    const e = 0.02
    for (let k = 0; k < 6; k++) {
      const s = this.sdf(p.x, p.y, p.z); let moved = false
      if (s < 0) { const gx = this.sdf(p.x + e, p.y, p.z) - this.sdf(p.x - e, p.y, p.z); const gy = this.sdf(p.x, p.y + e, p.z) - this.sdf(p.x, p.y - e, p.z); const gz = this.sdf(p.x, p.y, p.z + e) - this.sdf(p.x, p.y, p.z - e); const l = Math.hypot(gx, gy, gz) || 1; const m = (0.002 - s) / l; p.x += gx * m; p.y += gy * m; p.z += gz * m; moved = true }
      const dx = p.x - ZX; const dz = p.z - ZZ; const r = Math.hypot(dx, dz); if (r > ZR) { p.x = ZX + dx * ZR / r; p.z = ZZ + dz * ZR / r; moved = true }
      const f = this.floor(p.x, p.z); if (p.y < f) { p.y = f; moved = true } const top = this.land.height(ZX, ZZ) + this.top; if (p.y > top) { p.y = top; moved = true }
      if (!moved) return true
    }
    return this.free(p)
  }

  free (p) { return this.sdf(p.x, p.y, p.z) > -0.03 && Math.hypot(p.x - ZX, p.z - ZZ) < ZR + 0.02 && p.y > this.floor(p.x, p.z) - 0.03 && p.y < this.land.height(ZX, ZZ) + this.top + 0.03 }

  // идём мелкими шагами: так камера скользит вдоль стены, а не проскакивает сквозь неё
  walk (to, reach) {
    const p = this.pos; const was = new T.Vector3(); const d = new T.Vector3(); const n = Math.ceil(reach / 0.25)
    for (let i = 0; i < n; i++) { d.subVectors(to, p); const l = d.length(); if (l < 0.004) break; was.copy(p); p.addScaledVector(d, Math.min(1, 0.25 / l)); if (!this.solve(p)) { p.copy(was); break } if (p.distanceTo(was) < 0.002) break }
  }

  // ---------------------------------------------------------------- состояние
  target () { return this.t.set(this.tx, this.land.height(this.tx, this.tz) + this.th, this.tz) }

  take () { // положение камеры -> углы
    const v = this.pos.clone().sub(this.target()); let l = v.length(); if (l < 0.5) { v.set(0, 0.2, 1); l = 1 } this.dist = l; this.pitch = Math.asin(clamp(v.y / l, -1, 1)); this.yaw = Math.atan2(v.x, v.z)
  }

  sync () { Object.assign(this.goal, { yaw: this.yaw, pitch: this.pitch, dist: this.dist, tx: this.tx, tz: this.tz, th: this.th }) }

  put (p, t) { this.pos.copy(p); this.tx = t.x; this.tz = t.z; this.th = t.y - this.land.height(t.x, t.z); this.take(); this.sync(); this.aim() }

  jump (key) { const q = POINTS[key]; this.glide = null; const p = v3(q.p); this.solve(p); this.put(p, v3(q.t)) }

  // плавный переезд: дугой над крышами, высоту дуги подбираем так, чтобы ничего не задеть
  go (key, calm = false) {
    const q = POINTS[key]; const p1 = v3(q.p); this.solve(p1); const t1 = v3(q.t); const p0 = this.pos.clone(); const t0 = this.target().clone(); if (calm) { this.put(p1, t1); return }
    const p = new T.Vector3(); let arc = 0; const at = k => { const e = ease(k); p.lerpVectors(p0, p1, e); p.y += arc * 4 * e * (1 - e); return p }
    for (; arc < 30; arc += 1) { let ok = true; for (let i = 2; i < 200 && ok; i++) { at(i / 200); ok = this.sdf(p.x, p.y, p.z) > (i < 24 || i > 176 ? 0 : 0.12) && p.y > this.floor(p.x, p.z) - 0.05 } if (ok) break }
    this.glide = { t: 0, len: clamp(1.3 + p0.distanceTo(p1) / 24, 1.6, 3.6), at, t0, t1, key }
  }

  aim () { this.cam.position.copy(this.pos); this.cam.up.set(0, 1, 0); this.cam.lookAt(this.target()); this.cam.updateMatrixWorld() }

  stop () { if (this.glide) { this.glide = null; this.top = Math.max(HIGH, this.pos.y - this.land.height(ZX, ZZ)); this.take(); this.sync() } }

  // ---------------------------------------------------------------- что делает зритель
  turn (dx, dy) { this.stop(); const g = this.goal; g.yaw -= dx * 0.0052; g.pitch = clamp(g.pitch + dy * 0.0042, -0.22, 1.35) }

  zoom (k) { this.stop(); const g = this.goal; const d = g.dist * k; if (d < NEAR && k < 1) this.pan(0, (NEAR - d) * 1.4); g.dist = clamp(d, NEAR, FAR) }

  pan (right, ahead) { // в метрах, по земле
    this.stop(); const g = this.goal; const s = Math.sin(this.yaw); const c = Math.cos(this.yaw); let x = g.tx + right * c - ahead * s; let z = g.tz - right * s - ahead * c; const r = Math.hypot(x - ZX, z - ZZ); if (r > TR) { x = ZX + (x - ZX) * TR / r; z = ZZ + (z - ZZ) * TR / r } g.tx = x; g.tz = z
  }

  update (dt) {
    this.top = Math.max(HIGH, Math.min(this.top, this.pos.y - this.land.height(ZX, ZZ)) - dt * 9)      // после переезда дугой опускаемся плавно
    if (this.glide) {
      // точка едет по дуге, а камера идёт за ней теми же мелкими шагами, поэтому и в переезде ничего не задевает
      const g = this.glide; g.t += dt / g.len; const k = Math.min(g.t, 1); const to = g.at(k).clone(); this.top = 60; this.walk(to, Math.max(dt * 48, 0.25)); const t = g.t0.clone().lerp(g.t1, ease(k)); this.tx = t.x; this.tz = t.z; this.th = t.y - this.land.height(t.x, t.z)
      if (k === 1 && (this.pos.distanceTo(to) < 0.04 || g.t > 1.6)) { this.glide = null; this.take(); this.sync(); this.top = Math.max(HIGH, this.pos.y - this.land.height(ZX, ZZ)) } this.aim(); return
    }
    const K = this.keys; if (K.size) { const v = dt * clamp(this.dist * 0.55, 4, 16); const r = (K.has('right') ? 1 : 0) - (K.has('left') ? 1 : 0); const a = (K.has('up') ? 1 : 0) - (K.has('down') ? 1 : 0); if (r || a) this.pan(r * v, a * v); if (K.has('in')) this.zoom(1 - dt * 1.4); if (K.has('out')) this.zoom(1 + dt * 1.4) }
    const g = this.goal; const k = 1 - Math.exp(-dt * 11); this.yaw += (g.yaw - this.yaw) * k; this.pitch += (g.pitch - this.pitch) * k; this.dist += (g.dist - this.dist) * k; this.tx += (g.tx - this.tx) * k; this.tz += (g.tz - this.tz) * k; this.th += (g.th - this.th) * k
    const c = Math.cos(this.pitch); const to = this.target().clone().add(new T.Vector3(Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c).multiplyScalar(this.dist)); this.walk(to, Math.max(dt * 60, 0.25))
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

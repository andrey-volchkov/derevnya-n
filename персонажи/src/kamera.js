// Камера вокруг человека: тянем мышью, колесо приближает, за идущим едет сама. Сквозь избу и под землю не проходит.
import { T, clamp } from '../../деревня/src/core.js'

export class Look {
  constructor (camera, land, rig) { this.cam = camera; this.land = land; this.rig = rig; this.t = new T.Vector3(); this.to = new T.Vector3(); this.yaw = this.gy = 0; this.pitch = this.gp = 0.1; this.dist = this.gd = 6; this.min = 3.2; this.max = 50; this.aim = null; this.glide = 1; this.from = null }
  // смотреть на кого: aim отдаёт точку, view откуда смотреть (поворот, наклон, расстояние и, если за спиной стена, на сколько можно отвернуть от юга)
  set (aim, [yaw, pitch, dist, side = 0], jump = false) { this.aim = aim; const turn = ((yaw - this.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; this.gy = this.yaw + turn; this.mid = this.gy - yaw; this.side = side; this.gp = pitch; this.gd = dist; if (jump) { this.yaw = this.gy; this.pitch = pitch; this.dist = dist; this.t.copy(aim(this.to)); this.glide = 1; this.from = null } else { this.from = this.t.clone(); this.glide = 0 } }
  update (dt) {
    const k = 1 - Math.exp(-dt * 7); const to = this.aim(this.to); if (this.from) { this.glide = Math.min(1, this.glide + dt / 1.5); const s = this.glide * this.glide * (3 - 2 * this.glide); this.t.lerpVectors(this.from, to, s); if (this.glide >= 1) this.from = null } else this.t.copy(to)
    const slow = this.from ? 1 - Math.exp(-dt * 3.2) : k; this.yaw += (this.gy - this.yaw) * slow; this.pitch += (this.gp - this.pitch) * slow; this.dist += (this.gd - this.dist) * slow; this.put()
  }
  put () {
    const c = Math.cos(this.pitch); const dx = Math.sin(this.yaw) * c; const dy = Math.sin(this.pitch); const dz = Math.cos(this.yaw) * c; let far = this.dist
    for (let d = 0.8; d < this.dist; d += 0.25) if (this.rig.sdf(this.t.x + dx * d, this.t.y + dy * d, this.t.z + dz * d) < 0.15) { far = Math.max(0.8, d - 0.25); break }
    const p = this.cam.position.set(this.t.x + dx * far, this.t.y + dy * far, this.t.z + dz * far); p.y = Math.max(p.y, Math.max(this.land.height(p.x, p.z), this.land.water) + 0.45); this.cam.up.set(0, 1, 0); this.cam.lookAt(this.t)
  }
  listen (el, touched) {
    const on = new Map(); let gap = 0; const spin = (dx, dy) => { this.gy -= dx * 0.0052; if (this.side) this.gy = clamp(this.gy, this.mid - this.side, this.mid + this.side); this.gp = clamp(this.gp + dy * 0.0042, -0.22, 1.15); touched() }; const zoom = k => { this.gd = clamp(this.gd * k, this.min, this.max); touched() }
    el.addEventListener('pointerdown', e => { on.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); el.classList.add('held'); gap = 0 }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { on.delete(e.pointerId); gap = 0; if (!on.size) el.classList.remove('held') })
    el.addEventListener('pointermove', e => { const was = on.get(e.pointerId); if (!was) return; on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 1) return spin(e.clientX - was[0], e.clientY - was[1]); const [a, b] = [...on.values()]; const g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(gap / g); gap = g })
    el.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * 0.0012)) }, { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault())
    el.addEventListener('keydown', e => { const k = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k) { e.preventDefault(); spin(...k) } else if (e.key === '+' || e.key === '=') zoom(0.85); else if (e.key === '-') zoom(1.18) })
  }
}

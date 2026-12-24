// Проверка границ камеры: 120 тысяч случайных движений. Сначала npx vite build, потом node сцена/tools/camera.mjs
// Ошибка, если камера прошла сквозь предмет, под землю, за край, слишком высоко или прыгнула.
import { open } from './page.mjs'

const { page, close } = await open({ query: '?shot', width: 320, height: 200 })
await page.waitForFunction(() => window.app, null, { timeout: 60000 }); await page.evaluate(() => window.app.ready)
const report = await page.evaluate(() => {
  const a = window.app; const R = a.rig; const v = new a.T.Vector3(); const round = p => p.toArray().map(x => +x.toFixed(2))

  // настоящие точки предметов вокруг двора, разложенные по клеткам: по ним меряем, насколько близко подошла камера
  const CELL = 0.5; const grid = new Map(); const names = []; const at = x => Math.floor(x / CELL)
  const add = (x, y, z, who) => { if (Math.hypot(x + 1, z + 5) > 50) return; const k = `${at(x)},${at(y)},${at(z)}`; let g = grid.get(k); if (!g) grid.set(k, g = []); if (g.length < 80) g.push(x, y, z, who) }
  const cloud = (name, attr, matrices) => { if (!attr) return; const who = names.push(name) - 1; for (const M of matrices) for (let i = 0; i < attr.count; i++) { v.fromBufferAttribute(attr, i).applyMatrix4(M); add(v.x, v.y, v.z, who) } }
  for (const [name, c] of a.world.crowds) cloud(name, c.levels[0].geo.attributes.position, c.items.filter(it => it.tag !== 'forty').map(it => it.M))
  for (const r of a.world.roofs) cloud(r.name, r.me.geometry.attributes.iP, [r.me.matrix])
  const nearest = p => {
    let m = 9; let who = -1; const [i, j, k] = [at(p.x), at(p.y), at(p.z)]
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const g = grid.get(`${i + x},${j + y},${k + z}`); if (g) for (let n = 0; n < g.length; n += 4) { const d = Math.hypot(g[n] - p.x, g[n + 1] - p.y, g[n + 2] - p.z); if (d < m) { m = d; who = g[n + 3] } } }
    return [m, names[who]]
  }

  let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }; const pick = list => list[Math.floor(rnd() * list.length)]
  const POINTS = ['road', 'yard', 'oak']; const bad = { 'сквозь предмет': 0, 'за край': 0, 'под землю': 0, 'слишком высоко': 0, 'прыжок': 0, 'сломалась': 0 }; let close = [9, '', []]; let jump = 0; let frames = 0
  for (const key of POINTS) {
    R.jump(key); let op = ''; let left = 0; let dx = 0; let dy = 0; const prev = R.pos.clone()
    for (let f = 0; f < 40000; f++, frames++) {
      if (left-- <= 0) {
        op = pick(['turn', 'in', 'out', 'pan', 'keys', 'go', 'rest']); left = 10 + rnd() * 80; dx = (rnd() - 0.5) * 60; dy = (rnd() - 0.5) * 40; R.keys.clear()
        if (op === 'keys') R.keys.add(pick(['up', 'down', 'left', 'right'])); if (op === 'go') { if (rnd() < 0.4) R.go(pick(POINTS)); else left = 0 }
      }
      if (op === 'turn') R.turn(dx, dy); if (op === 'in') R.zoom(0.93); if (op === 'out') R.zoom(1.07); if (op === 'pan') R.pan(dx * 0.03, dy * 0.04)
      const glide = !!R.glide; R.update(1 / 40); const p = a.camera.position; const step = p.distanceTo(prev); prev.copy(p); jump = Math.max(jump, step)
      if (step > 2.6 && !glide) bad['прыжок']++; if (R.sdf(p.x, p.y, p.z) < -0.05) bad['сквозь предмет']++; if (p.y < a.land.height(p.x, p.z) + 1.2) bad['под землю']++
      if (!glide && Math.hypot(p.x + 1, p.z + 5) > 43.1) bad['за край']++; if (!glide && p.y > a.land.height(-1, -5) + R.top + 0.1) bad['слишком высоко']++; if (!Number.isFinite(p.x + p.y + p.z + a.camera.quaternion.x)) bad['сломалась']++
      if (f % 4 === 0) { const [d, who] = nearest(p); if (d < close[0]) close = [d, who, round(p)] }
    }
  }
  return { 'движений': frames, 'нарушения': bad, 'ближе всего, м': +close[0].toFixed(2), 'к чему': close[1], 'где': close[2], 'самый большой шаг, м': +jump.toFixed(2) }
})
console.log(report); await close(); process.exit(Object.values(report['нарушения']).some(Boolean) ? 1 : 0)

// Две проверки собранной страницы: границы камеры (60 тысяч случайных движений) и кнопка «Проверить скорость» от нажатия до строки.
//   npx vite build && node tools/check.mjs 1898
// Отрисовка выключена, поэтому числа скорости здесь ненастоящие: смотрим только, что проверка доходит до конца и возвращает всё на место.
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'

const root = fileURLToPath(new URL('../dist', import.meta.url)); const { page, close } = await open({ query: `?god=${process.argv[2] || 1800}&t=prud`, width: 480, height: 300, root })
await page.waitForFunction(() => document.body.classList.contains('ready') || window.app?.error, null, { timeout: 230000 }); const err = await page.evaluate(() => window.app.error); if (err) { console.log('Сбой:', err); await close(); process.exit(1) }
await page.evaluate(() => { const a = window.app; a.renderer.render = () => {}; a.testTime = { lap: 1.5, warm: 0.3, rest: 0.1, look: 0.15 } })

// ---- кнопка
const state = () => page.evaluate(() => { const $ = s => document.querySelector(s); return { text: $('#runText').textContent, open: $('#result').open, line: $('#resultLine').value, ui: !$('#ui').hidden, sharp: window.app.scale, points: document.querySelectorAll('#points button').length } })
const seen = []; await page.click('#test'); const start = Date.now(); let s; do { await page.waitForTimeout(250); s = await state(); if (s.text && s.text !== seen.at(-1)) seen.push(s.text) } while (!s.open && Date.now() - start < 60000)
console.log(seen.join(' | ')); console.log(s.line); await page.click('#close'); await page.waitForTimeout(300); const after = await state(); const button = seen.length === (await page.evaluate(() => window.app.meter.ext ? 2 : 1)) && s.open && !after.open && after.ui && after.sharp === 1 && (s.line.match(/кадров\/с/g) || []).length === 1; console.log(button ? 'Кнопка: проходит до конца' : 'Кнопка: СБОЙ ' + JSON.stringify(after))

// ---- камера
const report = await page.evaluate(() => {
  const a = window.app; const R = a.rig; const v = new a.T.Vector3(); a.fly = () => {}
  // настоящие точки построек, крыш и крон, разложенные по клеткам: по ним меряем, насколько близко подошла камера
  const CELL = 0.5; const grid = new Map(); const at = x => Math.floor(x / CELL); const add = (x, y, z, who) => { const k = `${at(x)},${at(y)},${at(z)}`; let g = grid.get(k); if (!g) grid.set(k, g = []); if (g.length < 60) g.push(x, y, z, who) }
  a.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry; if (o.renderOrder === 10) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); add(v.x, v.y, v.z, 'постройка') } } if (o.renderOrder === 20) { const p = o.userData.points; const b = o.material.uniforms.uBox.value; const w = b.w / 32767; for (let i = 0; i < p.length; i += 8) add(p[i] * w + b.x, p[i + 1] * w + b.y, p[i + 2] * w + b.z, 'крыша') } })
  const nearest = p => { let m = 9; let who = ''; const [i, j, k] = [at(p.x), at(p.y), at(p.z)]; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const g = grid.get(`${i + x},${j + y},${k + z}`); if (g) for (let n = 0; n < g.length; n += 4) { const d = Math.hypot(g[n] - p.x, g[n + 1] - p.y, g[n + 2] - p.z); if (d < m) { m = d; who = g[n + 3] } } } return [m, who] }
  let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }; const pick = list => list[Math.floor(rnd() * list.length)]; const POINTS = [...document.querySelectorAll('#points button')].map(b => b.dataset.point)
  const bad = { 'сквозь предмет': 0, 'за край': 0, 'под землю или в воду': 0, 'слишком высоко': 0, 'вплотную к человеку': 0, 'прыжок': 0, 'сломалась': 0 }; let close = [9, '', []]; let frames = 0; let far = 0; const first = {}
  let clock = 0; let men = 99      // люди тем временем ходят
  const note = (k, p, op) => { bad[k]++; first[k] = first[k] || [op, ...p.toArray().map(x => +x.toFixed(1))] }
  for (const key of POINTS) {
    R.jump(key); let op = ''; let left = 0; let dx = 0; let dy = 0; const prev = R.pos.clone()
    for (let f = 0; f < 10000; f++, frames++) {
      if (left-- <= 0) { op = pick(['turn', 'in', 'in', 'out', 'pan', 'keys', 'go', 'rest']); left = 10 + rnd() * 80; dx = (rnd() - 0.5) * 60; dy = (rnd() - 0.5) * 40; R.keys.clear(); if (op === 'keys') R.keys.add(pick(['up', 'down', 'left', 'right'])); if (op === 'go') { if (rnd() < 0.4) R.go(pick(POINTS)); else left = 0 } }
      if (op === 'turn') R.turn(dx, dy); if (op === 'in') R.zoom(0.93); if (op === 'out') R.zoom(1.07); if (op === 'pan') R.pan(dx * 0.05, dy * 0.07)
      const glide = !!R.glide; if (a.folk) a.folk.update(clock += 1 / 40, a.camera.position, null); R.update(1 / 40); const p = a.camera.position; const step = p.distanceTo(prev); prev.copy(p); const q = { x: p.x, z: p.z }; R.fence(q); far = Math.max(far, Math.hypot(p.x, p.z))
      if (step > Math.max(2.6, R.dist * 0.09) && !glide) note('прыжок', p, op); if (R.sdf(p.x, p.y, p.z) < -0.08) note('сквозь предмет', p, op); if (p.y < Math.max(a.land.height(p.x, p.z), a.land.water) + 1.2) note('под землю или в воду', p, op); if (!glide && Math.hypot(q.x - p.x, q.z - p.z) > 0.1) note('за край', p, op); if (!glide && p.y > R.top(p.x, p.z) + 0.1) note('слишком высоко', p, op); if (!Number.isFinite(p.x + p.y + p.z + a.camera.quaternion.x)) note('сломалась', p, op)
      if (a.folk) for (const { at } of R.men) { const d = Math.hypot(p.x - at.x, p.y - Math.min(Math.max(p.y, at.y), at.y + 1.5), p.z - at.z); men = Math.min(men, d); if (d < 2.4) note('вплотную к человеку', p, op) }
      if (f % 4 === 0) { const [d, who] = nearest(p); if (d < close[0]) close = [d, who, p.toArray().map(x => +x.toFixed(1))] }
    }
  }
  return { 'движений': frames, 'нарушения': bad, 'первые случаи': first, 'ближе всего, м': +close[0].toFixed(2), 'к чему': close[1], 'к людям, м': +men.toFixed(2), 'где': close[2], 'дальше всего от середины, м': Math.round(far) }
})
console.log(report); await close(); process.exit(button && !Object.values(report['нарушения']).some(Boolean) ? 0 : 1)

// Снять кадры собранной страницы и посчитать треугольники. Сначала npx vite build.
//   node деревня/tools/shot.mjs '{"w":1600,"h":900,"god":1800,"shots":[{"n":"пруд","go":"prud"},{"n":"крыша","p":[8.5,-9.5,5.6],"t":[2.2,-1,4.7],"f":30}]}'
// Кадр: n имя, go точка обзора или p откуда и t куда (метры карты: x на восток, y на север, z вверх); up: true, и z считается от земли под точкой, f угол, time секунда (облака, дым), js любой код (a это window.app).
// Кадры ложатся в /tmp/shots или в папку out. Рисует процессор, поэтому скорость по этим кадрам не оценивать.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { open } from '../../сцена/tools/page.mjs'

const cfg = JSON.parse(process.argv[2]); const out = cfg.out || '/tmp/shots'; fs.mkdirSync(out, { recursive: true })
const { page, close } = await open({ query: `?shot&god=${cfg.god || 1800}${cfg.query || ""}`, width: cfg.w || 1600, height: cfg.h || 900, root: process.env.ROOT || fileURLToPath(new URL('../dist', import.meta.url)) })
await page.waitForFunction(() => window.app, null, { timeout: 60000 })
const fault = await page.evaluate(() => Promise.race([window.app.ready.then(() => '', e => String(e.stack || e.message)), new Promise(done => setTimeout(() => done('не дождались загрузки'), 230000))]))
if (fault) { console.log('Сбой:', fault); await close(); process.exit(1) }

for (const s of cfg.shots) {
  const t0 = Date.now(); const r = await page.evaluate(async s => {
    const a = window.app; if (s.js) await eval(s.js)
    if (s.go) { a.rig.jump(s.go); a.rig.aim(); a.camera.fov = s.f || 40; a.camera.updateProjectionMatrix() } if (s.up) for (const q of [s.p, s.t]) q[2] += a.rig.land.height(q[0], -q[1]); if (s.p) a.look(s.p, s.t, s.f || 40); a.U.uTime.value = s.time ?? 3; for (let i = 0; i < 2; i++) a.svet?.lamps.step(9, a.U.uLamp.value); a.draw()
    const sum = {}; const name = { 10: 'постройки', 12: 'стволы', 14: 'фигуры', 20: 'солома', 22: 'листва', 24: 'сердцевины крон', 25: 'плетни', 48: 'дальний лес', 58: 'вода', 60: 'земля', 61: 'земля', 71: 'небо' }
    a.camera.updateMatrixWorld(); a.scene.traverse(o => { if (!o.isMesh || !o.visible || !o.geometry.index) return; const g = o.geometry; const n = (g.isInstancedBufferGeometry ? g.instanceCount : 1) * Math.min(g.drawRange.count, g.index.count) / 3; const k = name[o.renderOrder] || (o.renderOrder >= 40 && o.renderOrder < 46 ? (/uDeep/.test(o.material.vertexShader) ? 'вода' : 'трава') : 'прочее'); sum[k] = (sum[k] || 0) + n })
    return { url: a.renderer.domElement.toDataURL('image/jpeg', 0.94), all: a.renderer.info.render.triangles, calls: a.renderer.info.render.calls, sum, gl: a.renderer.getContext().getError() }
  }, s)
  const file = path.join(out, s.n + '.jpg'); fs.writeFileSync(file, Buffer.from(r.url.split(',')[1], 'base64')); const k = x => Math.round(x / 1e3)
  console.log(`${file}: ${(r.all / 1e6).toFixed(2)} млн треугольников вместе с отражением, вызовов ${r.calls}${r.gl ? ', ошибка GL ' + r.gl : ''}, ${((Date.now() - t0) / 1000).toFixed(1)} с. До отсечения, тысяч: ${Object.entries(r.sum).map(([n, v]) => `${n} ${k(v)}`).join(', ')}`)
}
await close()

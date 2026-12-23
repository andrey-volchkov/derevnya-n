// Скорость: счётчик кадров, время видеокарты, чёткость, которая сама подстраивается, и проверка с облётом.
import * as T from 'three'

export class Meter {
  constructor (gl) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.queue = []; this.ms = 16; this.gpu = 0; this.last = 0; this.log = null; const i = gl.getExtension('WEBGL_debug_renderer_info'); this.card = i ? String(gl.getParameter(i.UNMASKED_RENDERER_WEBGL)) : '' }

  // короткое имя видеокарты: из «ANGLE (AMD, AMD Radeon(TM) 840M Graphics (0x1234) Direct3D11 ..., D3D11)» остаётся «AMD Radeon(TM) 840M Graphics»
  get name () { const inner = /^ANGLE \((.*)\)/.exec(this.card); const part = inner ? (inner[1].split(',')[1] || inner[1]) : this.card.split(',')[0]; return part.replace(/\(0x[0-9A-Fa-f]+\)/g, '').replace(/\s(Direct3D|OpenGL|D3D)\S*.*$/, '').replace(/^\s*ANGLE Metal Renderer:\s*/, '').replace(/\s+/g, ' ').trim() || 'неизвестна' }

  tick (now) { const d = now - this.last; this.last = now; if (d > 0 && d < 5000) { this.ms += (Math.min(d, 1000) - this.ms) * 0.06; if (this.log) this.log.push(d) } return Math.min(Math.max(d, 0), 100) / 1000 }

  begin () { this.q = null; if (this.ext && this.queue.length < 8) { this.q = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.q) } }
  end () {
    const gl = this.gl; if (this.q) { gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.queue.push(this.q) }
    while (this.queue.length && gl.getQueryParameter(this.queue[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.queue.shift(); if (!gl.getParameter(this.ext.GPU_DISJOINT_EXT)) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; if (v > 0 && v < 2000) { this.gpu += (v - this.gpu) * (this.gpu ? 0.1 : 1); if (this.gpuLog) this.gpuLog.push(v) } } gl.deleteQuery(q) }
  }
}

// «Плавно»: если кадров меньше тридцати, сначала чуть снижаем чёткость, потом густоту мазков. Когда запас есть, возвращаем обратно.
export class Tuner {
  constructor () { this.reset() }
  reset () { this.scale = 1; this.grass = 1; this.wait = 1.2; this.calm = 0; this.block = 0 }
  step (dt, ms, min) {
    this.wait -= dt; this.block -= dt; if (this.wait > 0) return false
    if (ms > 33) { this.calm = 0; this.block = 12; if (this.scale > min + 0.01) this.scale = Math.max(min, this.scale * Math.max(0.82, Math.sqrt(30 / ms))); else if (this.grass > 0.5) this.grass = Math.max(0.5, this.grass - 0.17); else return false; this.wait = 0.9; return true }
    if (ms < 24) { this.calm += dt; if (this.calm > 2.5 && this.block < 0) { this.calm = 0; if (this.grass < 1) this.grass = Math.min(1, this.grass + 0.17); else if (this.scale < 1) this.scale = Math.min(1, this.scale + 0.06); else return false; this.wait = 1.2; return true } } else this.calm = 0
    return false
  }
}

// ---------------------------------------------------------------- проверка
const PARTS = ['smooth', 'beauty']
const TIME = { lap: 14, warm: 2.6, most: 40 }      // секунд на облёт, на разгон и предел на одну часть
const wait = () => new Promise(r => requestAnimationFrame(r)); const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(a.length, 1)
const V = (x, y, z) => new T.Vector3(x, z, -y)
// облёт всей деревни: от пруда по улице, мимо избы и дуба на холм, над большой дорогой и обратно
const eyes = new T.CatmullRomCurve3([V(12, -158, 8), V(22, -92, 6), V(18, -36, 9), V(12, -16, 3.4), V(-20, 2, 6), V(-34, 34, 14), V(-16, 84, 24), V(30, 96, 34), V(88, 20, 30), V(84, -60, 8), V(70, -118, 30), V(12, -158, 8)], false, 'centripetal')
const looks = new T.CatmullRomCurve3([V(24, 0, 2), V(24, 0, 2), V(6, 8, 3), V(0, 24, 3), V(-6, 34, 4), V(0, 60, 8), V(-20, 130, 14), V(-40, 170, 14), V(20, -10, 2), V(60, 40, 2), V(10, 20, 2), V(24, 0, 2)], false, 'centripetal')

// где облёт задел бы крышу или крону, приподнимаем его плавной дугой: маршрут один на все годы, а дома стоят по-разному
function route (app) {
  app.rig.men = []; const n = 700; const p = new T.Vector3(); const path = []; const lift = new Float32Array(n + 1)
  for (let i = 0; i <= n; i++) { eyes.getPoint(i / n, p); p.y = Math.max(p.y, Math.max(app.land.height(p.x, p.z), app.land.water) + 1.8); const y = p.y; while (app.rig.sdf(p.x, p.y, p.z) < 0.9 && p.y < y + 30) p.y += 0.2; lift[i] = p.y - y; p.y = y; path.push(p.clone()) }
  const up = lift.map((_, i) => { let m = 0; for (let j = 0; j <= n; j++) { const d = 1 - Math.abs(i - j) / 45; if (d > 0) m = Math.max(m, lift[j] * d * d * (3 - 2 * d) * 1.02) } return m })
  return (k, out) => { const i = Math.min(Math.floor(k * n), n - 1); const f = k * n - i; out.lerpVectors(path[i], path[i + 1], f); out.y += up[i] + (up[i + 1] - up[i]) * f }
}

export async function flight (app, { stage, stopped }) {
  const out = []; const cam = app.camera; const was = app.key; const at = route(app)
  for (let i = 0; i < PARTS.length; i++) {
    const mode = PARTS[i]; stage(i, mode, 0); await wait(); await wait(); app.setMode(mode); app.tuner.reset(); app.resize(); let t = 0; let last = performance.now(); const from = last; const { warm, lap } = { ...TIME, ...app.testTime }; const sharp = []; const grass = []
    app.fly = () => { const k = Math.min(Math.max(t - warm, 0) / lap, 1); at(k, cam.position); cam.lookAt(looks.getPoint(k)); cam.updateMatrixWorld() }
    while (t < warm + lap) {
      await wait(); if (stopped()) break; const now = performance.now(); t += Math.min((now - last) / 1000, 0.25); last = now; stage(i, mode, Math.max(0, t - warm) / lap)
      if (now - from > TIME.most * 1000 && app.meter.log && app.meter.log.length > 20) break
      if (t > warm) { if (!app.meter.log) { app.meter.log = []; app.meter.gpuLog = [] } sharp.push(app.tuner.scale); grass.push(app.tuner.grass) }
    }
    const f = (app.meter.log || []).slice().sort((a, b) => a - b); const g = app.meter.gpuLog || []; app.meter.log = app.meter.gpuLog = null; if (stopped()) break
    out.push({ mode, fps: 1000 / mean(f), low: 1000 / (f[Math.floor(f.length * 0.95)] || 1000), gpu: g.length ? mean(g) : 0, sharp: mean(sharp), grass: mean(grass), w: app.renderer.domElement.width, h: app.renderer.domElement.height, frames: f.length })
  }
  if (!stopped() && app.meter.ext) out.cost = await price(app, f => stage(PARTS.length, 'cost', f), stopped)
  app.fly = null; app.setMode(was); app.tuner.reset(); app.resize(); return stopped() ? null : out
}

// что сколько стоит: стоим на двух точках в «Плавно» при полной чёткости, прячем части картинки по одной и меряем время видеокарты
const SPOTS = { verh: 'с высоты', dvor: 'двор' }
const HIDE = ['', 'трава', 'листва', 'дома', 'люди', 'обработка', 'пруд', 'точки']      // «точки»: всё на месте, но точек на экране вдвое меньше
const NAME = { '': 'всё', 'точки': 'вдвое меньше точек' }; const middle = a => a.slice().sort((x, y) => x - y)[a.length >> 1]
async function price (app, stage, stopped) {
  const view = app.view; const res = []; const n = Object.keys(SPOTS).length * HIDE.length; let done = 0; const { rest, look } = { rest: 0.35, look: 0.8, ...app.testTime }; const pause = async s => { const to = performance.now() + s * 1000; do await wait(); while (performance.now() < to && !stopped()) }
  app.setMode('smooth'); app.still = true; app.fly = () => {}
  for (const [key, where] of Object.entries(SPOTS)) {
    app.rig.jump(key); const row = []
    for (const h of HIDE) {
      stage(done++ / n); if ((h === 'пруд' && !view.wet) || (h === 'люди' && !app.folk)) continue
      app.tuner.reset(); app.tuner.scale = h === 'точки' ? Math.SQRT1_2 : 1; app.resize(); view.without(h || null); await pause(rest); app.meter.gpuLog = []; await pause(look); if (stopped()) break
      if (app.meter.gpuLog.length) row.push([h, middle(app.meter.gpuLog)])
    }
    if (row.length) res.push([where, row])
  }
  view.without(); app.meter.gpuLog = null; app.still = false; return res
}
const costs = list => list.map(([where, row]) => `${where} ${row.map(([h, v]) => `${NAME[h] ?? 'без ' + { 'трава': 'травы', 'листва': 'листвы', 'дома': 'домов', 'люди': 'людей', 'обработка': 'обработки', 'пруд': 'пруда' }[h]} ${v.toFixed(1)}`).join(', ')}`).join('; ')

export function summary (res, app) {
  const n = v => Math.round(v); const name = { smooth: 'плавно', beauty: 'красиво' }; const part = r => `${name[r.mode]} ${n(r.fps)} кадров/с (внизу ${n(r.low)})${r.mode === 'smooth' ? `, чёткость ${n(r.sharp * 100)}%${r.grass < 0.99 ? `, мазки ${n(r.grass * 100)}%` : ''}` : ''}${r.gpu ? `, кадр ${r.gpu.toFixed(1)} мс` : ''}`
  return `Деревня ${app.year}: ${res.map(part).join('; ')}. Экран ${n(innerWidth * devicePixelRatio)}×${n(innerHeight * devicePixelRatio)}, рисуем ${res[0].w}×${res[0].h} и ${res[res.length - 1].w}×${res[res.length - 1].h}. Видеокарта: ${app.meter.name}.${res.cost?.length ? ` Разбор, мс: ${costs(res.cost)}.` : ''}`
}

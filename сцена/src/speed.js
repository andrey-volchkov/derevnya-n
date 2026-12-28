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

// «Плавно»: если кадров мало, сначала чуть снижаем чёткость, потом густоту травы. Когда запас есть, возвращаем обратно.
export class Tuner {
  constructor () { this.reset() }
  reset () { this.scale = 1; this.grass = 1; this.wait = 1.2; this.calm = 0; this.block = 0 }
  step (dt, ms, min) {
    this.wait -= dt; this.block -= dt; if (this.wait > 0) return false
    if (ms > 27) { this.calm = 0; this.block = 12; if (this.scale > min + 0.01) this.scale = Math.max(min, this.scale * Math.max(0.82, Math.sqrt(25 / ms))); else if (this.grass > 0.5) this.grass = Math.max(0.5, this.grass - 0.17); else return false; this.wait = 0.9; return true }
    if (ms < 19) { this.calm += dt; if (this.calm > 2.5 && this.block < 0) { this.calm = 0; if (this.grass < 1) this.grass = Math.min(1, this.grass + 0.17); else if (this.scale < 1) this.scale = Math.min(1, this.scale + 0.06); else return false; this.wait = 1.2; return true } } else this.calm = 0
    return false
  }
}

// ---------------------------------------------------------------- проверка
const PARTS = [['smooth', false], ['smooth', true], ['beauty', false], ['beauty', true]]
const TIME = { lap: 8, warm: 2.2, most: 26 }      // секунд на облёт, на разгон и предел на одну часть
const wait = () => new Promise(r => requestAnimationFrame(r)); const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(a.length, 1)
const V = (x, y, z) => new T.Vector3(x, z, -y)
const eyes = new T.CatmullRomCurve3([V(18.5, -32, 13.2), V(17, -20, 5), V(9, -12, 2.4), V(-3, -11, 2.2), V(-17, -12, 4.5), V(-27, 2, 9), V(-14, -20, 12), V(6, -31, 13.4), V(18.5, -32, 13.2)], false, 'centripetal')
const looks = new T.CatmullRomCurve3([V(5, -3, 7.9), V(2, 2, 4), V(-2, 0, 2.2), V(-5, 2, 2.4), V(-4, 8, 3), V(2, 9, 2.4), V(4, 14, 3), V(6, 6, 5), V(5, -3, 7.9)], false, 'centripetal')

export async function flight (app, { stage, stopped }) {
  const out = []; const cam = app.camera; const was = { key: app.key, forty: app.forty }
  for (let i = 0; i < PARTS.length; i++) {
    const [mode, forty] = PARTS[i]; stage(i, mode, forty, 0); await wait(); await wait(); app.setMode(mode); app.setForty(forty); app.tuner.reset(); app.resize(); let t = 0; let last = performance.now(); const from = last; const { warm, lap } = { ...TIME, ...app.testTime }; const sharp = []; const grass = []
    app.fly = () => { const k = Math.min(Math.max(t - warm, 0) / lap, 1); eyes.getPoint(k, cam.position); const h = app.land.height(cam.position.x, cam.position.z) + 1.6; if (cam.position.y < h) cam.position.y = h; cam.lookAt(looks.getPoint(k)); cam.updateMatrixWorld() }
    while (t < warm + lap) {
      await wait(); if (stopped()) break; const now = performance.now(); t += Math.min((now - last) / 1000, 0.25); last = now; stage(i, mode, forty, Math.max(0, t - warm) / lap)
      if (now - from > TIME.most * 1000 && app.meter.log && app.meter.log.length > 20) break
      if (t > warm) { if (!app.meter.log) { app.meter.log = []; app.meter.gpuLog = [] } sharp.push(app.tuner.scale); grass.push(app.tuner.grass) }
    }
    const f = (app.meter.log || []).slice().sort((a, b) => a - b); const g = app.meter.gpuLog || []; app.meter.log = app.meter.gpuLog = null; if (stopped()) break
    out.push({ mode, forty, fps: 1000 / mean(f), low: 1000 / (f[Math.floor(f.length * 0.95)] || 1000), gpu: g.length ? mean(g) : 0, sharp: mean(sharp), grass: mean(grass), w: app.renderer.domElement.width, h: app.renderer.domElement.height, frames: f.length })
  }
  app.fly = null; app.setMode(was.key); app.setForty(was.forty); app.tuner.reset(); app.resize(); return stopped() ? null : out
}

export function summary (res, app) {
  const n = v => Math.round(v); const name = { smooth: 'плавно', beauty: 'красиво' }; const part = r => `${name[r.mode]} ${r.forty ? 'сорок дворов' : 'один двор'} ${n(r.fps)} кадров/с (внизу ${n(r.low)})${r.mode === 'smooth' ? `, чёткость ${n(r.sharp * 100)}%${r.grass < 0.99 ? `, трава ${n(r.grass * 100)}%` : ''}` : ''}${r.gpu ? `, кадр ${r.gpu.toFixed(1)} мс` : ''}`
  return `Проверка 1: ${res.map(part).join('; ')}. Экран ${n(innerWidth * devicePixelRatio)}×${n(innerHeight * devicePixelRatio)}, рисуем ${res[0].w}×${res[0].h} и ${res[res.length - 1].w}×${res[res.length - 1].h}. Видеокарта: ${app.meter.name}.`
}

// Живая проба вида «Ожившая живопись»: тот же двор 1898 года, камера, точки и проверка скорости из «Движка».
import './style.css'
import { T, U, V, bin, image, Land, watch } from './core.js'
import painting from './painting.js'
import { Rig } from './camera.js'
import { Meter, Tuner } from './speed.js'
import { start, progress, fail } from './ui.js'

const q = new URLSearchParams(location.search); const SHOT = q.has('shot'); const canvas = document.querySelector('#view')
const attrs = { antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT }; const context = canvas.getContext('webgl2', attrs)
if (!context) { fail('Браузер не включил трёхмерную графику. Проверь в настройках браузера, что включено аппаратное ускорение, или открой страницу в Chrome или Edge.'); throw new Error('нет WebGL2') }
const renderer = new T.WebGLRenderer({ canvas, context, ...attrs }); renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.toneMapping = T.NoToneMapping; renderer.info.autoReset = false
const scene = new T.Scene(); const camera = new T.PerspectiveCamera(40, 1, .3, 6000)

// видеокарта не приняла программу: запоминаем причину, чтобы показать её словами, а не пустым экраном
let broken = ''; renderer.debug.onShaderError = (gl, program, vs, fs) => { const why = [gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs), gl.getProgramInfoLog(program)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); broken = broken || why || 'без объяснений'; console.error('Программа не собралась:', why) }
canvas.addEventListener('webglcontextlost', () => { if (SHOT) return; document.body.classList.remove('ready'); fail('Видеокарта сбросила картинку. Закрой другие тяжёлые вкладки и обнови страницу.') })

// «Плавно» для ноутбука: чёткость сама подстраивается. «Красиво»: полная чёткость экрана.
const MODES = { smooth: { maxPixels: 2.3e6, minScale: .55, adapt: true }, beauty: { maxPixels: 9e6, minScale: 1, adapt: false } }
const app = window.app = { T, U, renderer, scene, camera, key: 'smooth', mode: MODES.smooth, tris: 0, lush: 1, meter: new Meter(renderer.getContext()), tuner: new Tuner(), fly: null }
app.setMode = k => { app.mode = MODES[k]; app.key = k; thin(1) }
const thin = v => { if (v !== app.lush) { app.lush = v; app.view.thin(v) } }

app.resize = () => {
  const w = innerWidth; const h = innerHeight; const pr = +q.get('pr') || Math.min(devicePixelRatio, Math.sqrt(app.mode.maxPixels / (w * h))) * (app.mode.adapt ? app.tuner.scale : 1); renderer.setPixelRatio(pr); renderer.setSize(w, h, false)
  camera.aspect = w / h; if (!SHOT) camera.fov = 2 * Math.atan(Math.tan(20 * Math.PI / 180) * Math.min(Math.max(1, 1.45 / camera.aspect), 1.9)) * 180 / Math.PI; camera.updateProjectionMatrix(); app.view.size(renderer.domElement.width, renderer.domElement.height)
}
app.draw = () => {
  camera.updateMatrixWorld(); U.uEye.value.copy(camera.position); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / renderer.domElement.height
  renderer.info.reset(); app.meter.begin(); app.view.draw(); app.meter.end(); app.tris = renderer.info.render.triangles; app.calls = renderer.info.render.calls
}
// для снимков: камера в координатах исходной сцены (x вправо, y на север, z вверх)
app.look = (p, t, fov = 40) => { camera.position.set(p[0], p[2], -p[1]); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(t[0], t[2], -t[1]); camera.updateProjectionMatrix() }

async function boot () {
  const show = SHOT ? () => {} : progress(); watch(22.6e6, show)
  const [izba, vars, yard, small, plants, land, looks, gn, gm, gf] = await Promise.all([...['izba', 'var', 'yard', 'small', 'plants', 'land', 'looks'].map(n => bin(n + '.bin')), ...['near', 'mid', 'far'].map(n => image(`ground_${n}.jpg`))])
  show(1); if (!SHOT) await new Promise(a => setTimeout(a, 60))
  const D = { izba, var: vars, yard, small, plants, looks, land: new Land(land), rows: land.head.rows, forest: land.arr('forest'), maps: { gn, gm, gf } }; app.land = D.land
  app.view = await painting({ renderer, scene, camera, D }); app.rig = new Rig(camera, D.land, D.rows, plants)
  const M = new T.Matrix4(); scene.traverse(o => { if (o.isInstancedMesh && /^(izba|well|line|cross|barn)\./.test(o.name)) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); app.rig.spikes(o.geometry, M) } })
  app.rig.jump('road'); app.resize(); addEventListener('resize', app.resize); app.draw(); if (broken) throw new Error(broken)
}

const loop = now => {
  const dt = app.meter.tick(now); U.uTime.value = now / 1000; if (app.fly) app.fly(); else app.rig.update(dt)
  if (app.mode.adapt && !document.hidden && app.tuner.step(dt, app.meter.ms, app.mode.minScale)) { thin(app.tuner.grass); app.resize() }
  app.draw(); app.onFrame && app.onFrame(now); requestAnimationFrame(loop)
}
app.ready = boot(); app.ready.then(() => { document.body.classList.add('ready'); if (SHOT) return; start(app, app.rig); requestAnimationFrame(loop) }).catch(e => { console.error(e); app.error = String(e.stack || e); if (broken) fail('Видеокарта не приняла часть рисунка. Скопируй строку ниже и пришли её в ветку «Визуал».', `${app.meter.name}: ${broken}`.slice(0, 900)); else fail(`Не получилось собрать двор: ${e.message}. Обнови страницу.`) })

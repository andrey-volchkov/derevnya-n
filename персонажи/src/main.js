// Проба людей: двор 1898 года из сцены «Движка», жители за делом. Код «Движка» взят как есть, здесь только люди, камера и кнопки.
import './style.css'
import { T, U, bin, image, json, watch } from '../../деревня/src/core.js'
import village from '../../деревня/src/village.js'
import { Rig } from '../../деревня/src/camera.js'
import { Meter, Tuner } from '../../деревня/src/speed.js'
import { Folk, NEAR } from './lyudi.js'
import { CAST as CAST_1898, CAST_1800, CAST_1812 } from './mesto.js'
import { Look } from './kamera.js'
import { night } from './noch.js'
import { buttons, fail, progress } from './knopki.js'

const q = new URLSearchParams(location.search); const SHOT = q.has('shot'); const YEAR = 1898; const GODS = { 1800: CAST_1800, 1812: CAST_1812 }; const GOD = GODS[q.get('god')] ? +q.get('god') : YEAR; const WHOSE = GOD === YEAR ? 'lyudi' : `lyudi-${GOD}`; const canvas = document.querySelector('#view')
const CAST = GODS[GOD] || CAST_1898
const attrs = { antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT }; const context = canvas.getContext('webgl2', attrs)
if (!context) { fail('Браузер не включил трёхмерную графику. Проверь в настройках браузера, что включено аппаратное ускорение, или открой страницу в Chrome или Edge.'); throw new Error('нет WebGL2') }
const renderer = new T.WebGLRenderer({ canvas, context, ...attrs }); renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.toneMapping = T.NoToneMapping; renderer.info.autoReset = false
const scene = new T.Scene(); const camera = new T.PerspectiveCamera(34, 1, 0.12, 6000); let broken = ''
renderer.debug.onShaderError = (gl, program, vs, fs) => { const why = [gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs), gl.getProgramInfoLog(program)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); broken = broken || why || 'без объяснений'; console.error('Программа не собралась:', why) }

const MODES = { smooth: { minScale: 0.6, adapt: true }, beauty: { minScale: 1, adapt: false } }
const app = window.app = { T, U, renderer, scene, camera, year: YEAR, key: 'smooth', mode: MODES.smooth, tris: 0, meter: new Meter(renderer.getContext()), tuner: new Tuner(), cast: CAST, Folk }
const frustum = new T.Frustum(); const VP = new T.Matrix4(); const thin = v => { if (v !== app.lush) { app.lush = v; app.view.thin(v) } }
app.setMode = k => { app.mode = MODES[k]; app.key = k; app.view.detail(k); app.folk.near = NEAR[k]; thin(1) }
app.resize = () => { const w = innerWidth; const h = innerHeight; const pr = +q.get('pr') || Math.min(devicePixelRatio, Math.sqrt(9e6 / (w * h))) * (app.mode.adapt ? app.tuner.scale : 1); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; if (!SHOT) camera.fov = 2 * Math.atan(Math.tan(17 * Math.PI / 180) * Math.min(Math.max(1, 1.45 / camera.aspect), 1.9)) * 180 / Math.PI; camera.updateProjectionMatrix(); app.view.size(renderer.domElement.width, renderer.domElement.height) }
app.draw = () => {
  camera.updateMatrixWorld(); U.uEye.value.copy(camera.position); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / renderer.domElement.height; frustum.setFromProjectionMatrix(VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); app.folk.update(U.uTime.value, camera.position, frustum); app.folk.pick()
  renderer.info.reset(); app.meter.begin(); app.view.draw(); app.meter.end(); app.tris = renderer.info.render.triangles
}
app.look = (p, t, fov = 40) => { camera.position.set(p[0], p[2], -p[1]); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(t[0], t[2], -t[1]); camera.updateProjectionMatrix() }
// для снимков: человек i, повёрнутый к нам на turn; high: на какой высоте в долях роста центр кадра
app.close = (i, { turn = 0, up = 0.05, dist = 4.5, high = 0.5, fov = 34, time = U.uTime.value } = {}) => { const m = app.folk.where(app.folk.men[i], time); const b = m.at; const a = m.yaw + turn; const y = b.y + m.head.H * high; camera.position.set(b.x + Math.sin(a) * dist, y + up * dist, b.z + Math.cos(a) * dist); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(b.x, y, b.z); camera.updateProjectionMatrix() }

// для проверки: один житель в восьми точках движения рядом, без травы
app.row = (who, act, { n = 8, gap = 1.3, turn = 0, ...more } = {}) => { const f = app.folk; f.meshes.forEach(m => m.removeFromParent()); const T_ = f.info.who[who].acts[act].time; const az = turn * 180 / Math.PI; const list = Array.from({ length: n }, (_, i) => { const x = 11 + (i - (n - 1) / 2) * gap; const s = Math.sin(turn); const c = Math.cos(turn); return { who, act, at: [x, -12], az: 180 - az, way: f.info.who[who].acts[act].speed === 0 ? null : [[x - 30 * s, -12 + 30 * c], [x, -12], [x + 30 * s, -12 - 30 * c], [x + 30 * s + 40 * c, -12 - 30 * c + 40 * s], [x - 30 * s + 40 * c, -12 + 30 * c + 40 * s]], late: i * T_ / n, look: 0, gait: 0, mirror: false, tall: 1, glance: false, ...more } }); app.folk = new Folk(f.pk, f.picture, app.land, list); app.scene.add(...app.folk.meshes); for (const m of app.folk.men) if (m.way) { let best = 0; let d = 1e9; for (let k = 0; k < m.way.long; k += 0.05) { m.way.at(k, m.at); const e = Math.hypot(m.at.x - m.home[0], m.at.z - 12); if (e < d) { d = e; best = k } } m.start = best } app.view.thin(0) }
// то же для разных: ['muzhik:kulak', ...] рядом, каждый повёрнут на turn
app.line = (names, { gap = 1.3, turn = 0, y = -12 } = {}) => { const f = app.folk; f.meshes.forEach(m => m.removeFromParent()); app.folk = new Folk(f.pk, f.picture, app.land, names.map((n, i) => { const [who, act, hold] = n.split(':'); return { who, act, at: [11 + (i - (names.length - 1) / 2) * gap, y], az: 180 - turn * 180 / Math.PI, look: 0, gait: 0, mirror: false, tall: 1, hold: hold ? +hold : undefined } })); app.scene.add(...app.folk.meshes); app.view.detail('smooth') }
// прежние простые фигуры рядом с нашими убираем, гусей сдвигаем с дороги, по которой он идёт
function clear (figures) { for (const [n, list] of Object.entries(figures)) { if (/^man/.test(n)) figures[n] = list.filter(([x, y]) => Math.hypot(x - 3, y + 10) > 24); if (/^goose/.test(n)) for (const g of list) if (g[0] > 0 && g[0] < 8 && g[1] < -6 && g[1] > -11) { g[0] -= 11.5; g[1] += 0.4 } } }

async function boot () {
  const show = SHOT ? () => {} : progress(); watch(__TOTAL__, show); const [pk, men, picture, plants, rows, near, far, brush, daub] = await Promise.all([bin(`${YEAR}.bin`), bin(`${WHOSE}.bin`), image(`${WHOSE}.jpg`), bin('trees.bin'), json('postroiki.json'), image(`${YEAR}-near.jpg`), image(`${YEAR}-far.jpg`), image('brush.png'), image('daub.png')])
  show(1); if (!SHOT) await new Promise(a => setTimeout(a, 60)); clear(pk.head.figures)
  app.view = await village({ renderer, scene, camera, year: YEAR, pk, plants, rows, maps: { near, far, brush, daub } }); app.night = night(scene); const land = app.land = app.view.land
  app.folk = new Folk(men, picture, land, CAST); scene.add(...app.folk.meshes); app.rig = new Rig(camera, land, { edge: pk.head.camera.edge, boxes: pk.head.boxes, trees: pk.head.trees, kinds: plants.head.kinds, fence: pk.head.fence }); app.eye = new Look(camera, land, app.rig)
  app.resize(); addEventListener('resize', app.resize); app.look([13.5, -15, 2], [8.5, -7, 1]); app.view.warm(); app.draw(); if (broken) throw new Error(broken)
}
const loop = now => { const dt = app.meter.tick(now); U.uTime.value = now / 1000; if (app.fly) app.fly(now); else app.eye.update(dt); if (app.mode.adapt && !app.still && !document.hidden && app.tuner.step(dt, app.meter.ms, app.mode.minScale)) { thin(app.tuner.grass); app.resize() } app.draw(); app.onFrame && app.onFrame(now); requestAnimationFrame(loop) }
canvas.addEventListener('webglcontextlost', () => { if (SHOT) return; document.body.classList.remove('ready'); fail('Видеокарта сбросила картинку. Закрой другие тяжёлые вкладки и обнови страницу.') })
app.ready = boot(); app.ready.then(() => { document.body.classList.add('ready'); if (SHOT) return; buttons(app, q.get('otkuda')); requestAnimationFrame(loop) }).catch(e => { console.error(e); app.error = String(e.stack || e); if (broken) fail('Видеокарта не приняла часть рисунка. Скопируй строку ниже и пришли её в ветку «Персонажи».', `${app.meter.name}: ${broken}`.slice(0, 900)); else fail(`Не получилось собрать двор: ${e.message}. Обнови страницу.`) })

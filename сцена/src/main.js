// Живой кусок: двор 1898 года в браузере.
import * as T from 'three'
import './style.css'
import { Loader, layers, tex } from './load.js'
import { U, setLight, setTaps, makeSky, SunMap } from './light.js'
import { setTextures } from './house.js'
import { Land } from './land.js'
import { Grass } from './grass.js'
import { World } from './world.js'
import { Flowers } from './flowers.js'
import { MODES } from './modes.js'
import { Rig } from './camera.js'
import { Meter, Tuner } from './speed.js'
import { fortyRows, meadow } from './forty.js'
import { start, progress, fail } from './ui.js'

const q = new URLSearchParams(location.search); const SHOT = q.has('shot')
const canvas = document.querySelector('#view')
const attrs = { antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false, preserveDrawingBuffer: SHOT }; const context = canvas.getContext('webgl2', attrs)
if (!context) { fail('Браузер не включил трёхмерную графику. Проверь в настройках браузера, что включено аппаратное ускорение, или открой страницу в Chrome или Edge.'); throw new Error('нет WebGL2') }
const renderer = new T.WebGLRenderer({ canvas, context, ...attrs })
renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.toneMapping = T.NoToneMapping; renderer.sortObjects = true; renderer.info.autoReset = false
const scene = new T.Scene(); const camera = new T.PerspectiveCamera(40, 1, .15, 5200)
const linear = !!renderer.extensions.get('OES_texture_float_linear'); renderer.extensions.get('EXT_color_buffer_float')

// видеокарта не приняла программу: запоминаем причину, чтобы показать её словами, а не пустым экраном
let broken = ''; renderer.debug.onShaderError = (gl, program, vs, fs) => { const why = [gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs), gl.getProgramInfoLog(program)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); broken = broken || why || 'без объяснений'; console.error('Программа не собралась:', why) }
canvas.addEventListener('webglcontextlost', () => { if (SHOT) return; document.body.classList.remove('ready'); fail('Видеокарта сбросила картинку. Закрой другие тяжёлые вкладки и обнови страницу.') })

async function load (onProgress) {
  const L = new Loader(29.7e6, onProgress)
  const [izba, vars, yard, small, plants, land, light, matA, matN, wear, sky, ta, tn, gn, gm, gf, gk, tu] = await Promise.all([
    L.bin('izba.bin'), L.bin('var.bin'), L.bin('yard.bin'), L.bin('small.bin'), L.bin('plants.bin'), L.bin('land.bin'), L.bin('light.bin'), L.pixels('mat_a.jpg'), L.pixels('mat_n.jpg'), L.image('wear.jpg'), L.image('sky.webp'), L.image('trees_a.webp'), L.image('trees_n.webp'), L.image('ground_near.jpg'), L.image('ground_mid.jpg'), L.image('ground_far.jpg'), L.image('ground_mask.jpg'), L.image('turf.jpg')])
  return { packs: { izba, var: vars, yard, small, plants, land }, light, matA, matN, wear, sky, ta, tn, maps: { near: gn, mid: gm, far: gf, mask: gk, turf: tu } }
}

export const app = { renderer, scene, camera, mode: MODES.smooth, key: 'smooth', forty: false, tris: 0, meter: new Meter(renderer.getContext()), tuner: new Tuner(), fly: null }

async function boot () {
  const show = SHOT ? () => {} : progress(); const D = await load(show); show(1); if (!SHOT) await new Promise(a => setTimeout(a, 60))
  setLight(D.light, D.sky, D.wear); setTextures(layers(D.matA, 8, true), layers(D.matN, 8, false))
  const land = app.land = new Land(D.packs.land, D.maps); const world = app.world = new World(D.packs, land, tex(D.ta, { srgb: false, wrap: T.ClampToEdgeWrapping, aniso: 4 }), tex(D.tn, { wrap: T.ClampToEdgeWrapping, aniso: 1 })); app.grass = new Grass(D.packs.land, land, linear); app.rows = D.packs.land.head.rows; app.flowers = new Flowers(D.packs.land, land, D.packs.plants)
  const far = r => /^(izba|barn)\d/.test(r.m) || (r.m === 'fence' && r.own === 0) || r.m === 'suslon'; world.add(app.rows.filter(r => !far(r))); world.add(app.rows.filter(far), 'near'); world.build(); scene.add(land.mesh, land.crops(), world.group, app.flowers.group, app.grass.group, makeSky())
  setMode(q.get('mode') === 'beauty' ? 'beauty' : 'smooth'); sunMaps(); app.rig = new Rig(camera, land, app.rows, D.packs.plants); for (const [k, c] of world.crowds) if (/^(izba|well|line|cross|barn)$|\.w$/.test(k)) for (const it of c.items) app.rig.spikes(c.levels[c.levels.length - 1].geo, it.M); app.rig.jump('road')
  resize(); addEventListener('resize', resize); if (SHOT) return
  // всё тяжёлое, пока висит заставка: собираем программы для видеокарты и рисуем первый кадр
  await renderer.compileAsync(scene, camera); draw(); if (broken) throw new Error(broken)
}

export function setMode (k) { app.mode = MODES[k]; app.key = k; app.grass.set(app.mode.grass); app.lush = 1; setTaps(app.mode.taps) }

// «сорок дворов»: соседи прячутся, вместо них 39 копий двора на склонах
export function setForty (on) {
  if (on === app.forty) return; app.forty = on; const w = app.world; if (on && !app.copies) { app.copies = fortyRows(app.land, app.rows); w.add(app.copies, 'forty'); w.build() }
  w.show('near', !on); w.show('forty', on); meadow(on); sunMaps()
}

function sunMaps () {
  const near = app.near = app.near || new SunMap(4096, 'uShN', 'uShNm', 0); const far = app.farMap = app.farMap || new SunMap(4096, 'uShF', 'uShFm', 1)
  const h = app.land.height(0, 0); app.world.update(camera.position, null, app.mode, true); const F = app.forty ? [-190, 230, -330] : [-150, 150, -190]
  near.render(renderer, scene, new T.Box3(new T.Vector3(-26, h - 1.5, -25), new T.Vector3(19, h + 7, 14)), .02)
  far.render(renderer, scene, new T.Box3(new T.Vector3(F[0], h - 6, F[2]), new T.Vector3(F[1], h + 34, 90)), .10)
}

function resize () {
  const w = innerWidth; const h = innerHeight; const pr = Math.min(devicePixelRatio, Math.sqrt(app.mode.maxPixels / (w * h))) * (app.mode.adapt ? app.tuner.scale : 1); renderer.setPixelRatio(pr); renderer.setSize(w, h, false)
  camera.aspect = w / h; if (!SHOT) camera.fov = 2 * Math.atan(Math.tan(20 * Math.PI / 180) * Math.min(Math.max(1, 1.45 / camera.aspect), 1.9)) * 180 / Math.PI; camera.updateProjectionMatrix()
}

// чёткость и густота травы под этот компьютер (только «плавно»)
function tune (dt) { if (!app.mode.adapt || document.hidden || !app.tuner.step(dt, app.meter.ms, app.mode.minScale)) return; if (app.tuner.grass !== app.lush) { app.lush = app.tuner.grass; app.grass.set({ ...app.mode.grass, d0: app.mode.grass.d0 * app.lush }) } resize() }

const fr = new T.Frustum(); const pv = new T.Matrix4()
export function draw () {
  camera.updateMatrixWorld(); U.uEye.value.copy(camera.position); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / renderer.domElement.height
  fr.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); app.tris = app.world.update(camera.position, fr, app.mode) + app.flowers.update(camera.position, fr, app.mode.flowers); app.grass.update(camera.position, fr); app.parts = { предметы: app.tris, трава: app.grass.count }; app.tris += app.grass.count
  renderer.info.reset(); app.meter.begin(); renderer.render(scene, camera); app.meter.end()
}

function loop (now) {
  const dt = app.meter.tick(now); U.uTime.value = now / 1000; if (app.fly) app.fly(); else app.rig.update(dt)
  tune(dt); draw(); app.onFrame && app.onFrame(now); requestAnimationFrame(loop)
}

// для снимков: камера в координатах исходной сцены (x вправо, y на север, z вверх)
app.look = (p, t, fov = 40) => { camera.position.set(p[0], p[2], -p[1]); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(t[0], t[2], -t[1]); camera.updateProjectionMatrix() }
Object.assign(app, { draw, setMode, setForty, resize, U, T }); window.app = app
app.ready = boot()
app.ready.then(() => { document.body.classList.add('ready'); if (SHOT) return; start(app, app.rig); requestAnimationFrame(loop) }).catch(e => { console.error(e); document.body.dataset.error = e.message; if (broken) fail('Видеокарта не приняла часть рисунка. Скопируй строку ниже и пришли её в ветку «Движок».', `${app.meter.name}: ${broken}`.slice(0, 900)); else fail(`Не получилось собрать двор: ${e.message}. Обнови страницу.`) })

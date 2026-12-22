// Живой кусок: двор 1898 года в браузере.
import * as T from 'three'
import './style.css'
import { Loader, layers, tex } from './load.js'
import { U, setLight, setTaps, makeSky, SunMap } from './light.js'
import { setTextures } from './house.js'
import { Land } from './land.js'
import { Grass } from './grass.js'
import { World } from './world.js'
import { MODES } from './modes.js'

const q = new URLSearchParams(location.search); const SHOT = q.has('shot')
const canvas = document.querySelector('#view')
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false, preserveDrawingBuffer: SHOT })
renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.toneMapping = T.NoToneMapping; renderer.sortObjects = true; renderer.info.autoReset = false
const scene = new T.Scene(); const camera = new T.PerspectiveCamera(40, 1, .15, 5200)
const linear = !!renderer.extensions.get('OES_texture_float_linear'); renderer.extensions.get('EXT_color_buffer_float')

async function load (onProgress) {
  const L = new Loader(27.4e6, onProgress)
  const [izba, vars, yard, small, plants, land, light, matA, matN, wear, sky, ta, tn, gn, gm, gf, gk] = await Promise.all([
    L.bin('izba.bin'), L.bin('var.bin'), L.bin('yard.bin'), L.bin('small.bin'), L.bin('plants.bin'), L.bin('land.bin'), L.bin('light.bin'), L.pixels('mat_a.jpg'), L.pixels('mat_n.jpg'), L.image('wear.jpg'), L.image('sky.webp'), L.image('trees_a.webp'), L.image('trees_n.webp'), L.image('ground_near.jpg'), L.image('ground_mid.jpg'), L.image('ground_far.jpg'), L.image('ground_mask.jpg')])
  return { packs: { izba, var: vars, yard, small, plants, land }, light, matA, matN, wear, sky, ta, tn, maps: { near: gn, mid: gm, far: gf, mask: gk } }
}

export const app = { renderer, scene, camera, mode: MODES.smooth, scale: 1, tris: 0 }

async function boot () {
  const D = await load(f => { document.documentElement.style.setProperty('--load', f) })
  setLight(D.light, D.sky, D.wear); setTextures(layers(D.matA, 8, true), layers(D.matN, 8, false))
  const land = app.land = new Land(D.packs.land, D.maps); const world = app.world = new World(D.packs, land, tex(D.ta, { srgb: false, wrap: T.ClampToEdgeWrapping, aniso: 4 }), tex(D.tn, { wrap: T.ClampToEdgeWrapping, aniso: 1 })); const grass = app.grass = new Grass(D.packs.land, land, linear)
  world.add(D.packs.land.head.rows); world.build(); scene.add(land.mesh, land.crops(), land.turf(), world.group, grass.group, makeSky())
  setMode(q.get('mode') === 'beauty' ? 'beauty' : 'smooth'); sunMaps()
  resize(); addEventListener('resize', resize)
}

export function setMode (k) { app.mode = MODES[k]; app.key = k; app.grass.set(app.mode.grass); setTaps(app.mode.taps); app.dirty = true }

function sunMaps () {
  const near = app.near = app.near || new SunMap(4096, 'uShN', 'uShNm', 0); const far = app.farMap = app.farMap || new SunMap(4096, 'uShF', 'uShFm', 1)
  const h = app.land.height(0, 0); app.world.update(camera.position, null, app.mode, true)
  near.render(renderer, scene, new T.Box3(new T.Vector3(-26, h - 1.5, -25), new T.Vector3(19, h + 7, 14)), .02)
  far.render(renderer, scene, new T.Box3(new T.Vector3(-150, h - 6, -190), new T.Vector3(150, h + 34, 90)), .10)
}

function resize () { const w = innerWidth; const h = innerHeight; const pr = Math.min(devicePixelRatio, Math.sqrt(app.mode.maxPixels / (w * h))) * app.scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); app.dirty = true }

const fr = new T.Frustum(); const pv = new T.Matrix4()
export function draw () {
  camera.updateMatrixWorld(); U.uEye.value.copy(camera.position); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / renderer.domElement.height
  fr.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); app.tris = app.world.update(camera.position, fr, app.mode); app.grass.update(camera.position, fr); app.parts = { предметы: app.tris, трава: app.grass.count }; app.tris += app.grass.count
  renderer.info.reset(); renderer.render(scene, camera)
}

// для снимков: камера в координатах исходной сцены (x вправо, y на север, z вверх)
app.look = (p, t, fov = 40) => { camera.position.set(p[0], p[2], -p[1]); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(t[0], t[2], -t[1]); camera.updateProjectionMatrix() }
app.draw = draw; app.setMode = setMode; app.resize = resize; app.U = U; app.T = T; window.app = app
app.ready = boot().then(() => { document.body.classList.add('ready') }).catch(e => { console.error(e); document.body.dataset.error = e.message; throw e })
if (!SHOT) app.ready.then(() => { app.look([18.5, -32, 13.2], [10.2, -14.2, 10]); const loop = t => { U.uTime.value = t / 1000; draw(); requestAnimationFrame(loop) }; requestAnimationFrame(loop) })

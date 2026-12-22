import { T, U, V, bin, image, Land } from './core.js'
const q = new URLSearchParams(location.search); const look = q.get('look') || '1'; const canvas = document.querySelector('#view')
const renderer = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.toneMapping = T.NoToneMapping; renderer.info.autoReset = false
renderer.debug.onShaderError = (gl, p, vs, fs) => console.error('ШЕЙДЕР', gl.getProgramInfoLog(p), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs))
const scene = new T.Scene(); const camera = new T.PerspectiveCamera(40, 1, .3, 6000); const app = window.app = { T, U, renderer, scene, camera }
app.look = (p, t, fov = 40) => { camera.position.set(p[0], p[2], -p[1]); app.aim = V(t[0], t[2], -t[1]); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(app.aim) }
async function boot () {
  const [izba, vars, yard, small, plants, land, looks, gn, gm, gf, gk] = await Promise.all([...['izba', 'var', 'yard', 'small', 'plants', 'land'].map(n => bin(`yard/${n}.bin`)), bin('data/looks.bin'), ...['near', 'mid', 'far', 'mask'].map(n => image(`yard/ground_${n}.jpg`))])
  const D = app.D = { izba, var: vars, yard, small, plants, looks, land: new Land(land), rows: land.head.rows, road: land.head.road, forest: land.arr('forest'), maps: { gn, gm, gf, gk } }; app.look([18.5, -32, 13.2], [4.94, -2.92, 7.94])
  app.size = () => { const pr = +(q.get('pr') || Math.min(devicePixelRatio, 1.5)); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); app.w = renderer.domElement.width; app.h = renderer.domElement.height }; app.size()
  const kit = await import({ 1: './painting.js', 2: './haze.js', 3: './craft.js' }[look]); app.view = await kit.default({ app, renderer, scene, camera, D })
  addEventListener('resize', () => { app.size(); app.view.size(app.w, app.h) }); app.view.size(app.w, app.h); app.draw()
}
app.draw = () => { camera.updateMatrixWorld(); U.uEye.value.copy(camera.position); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / app.h; renderer.info.reset(); app.view.draw(); app.tris = renderer.info.render.triangles; app.calls = renderer.info.render.calls }
app.ready = boot(); app.ready.then(async () => { if (q.has('shot')) return; const { OrbitControls } = await import('./node_modules/three/examples/jsm/controls/OrbitControls.js').catch(() => import('../node_modules/three/examples/jsm/controls/OrbitControls.js')); const c = new OrbitControls(camera, canvas); c.target.copy(app.aim); c.maxPolarAngle = 1.5; c.maxDistance = 60; c.minDistance = 8; c.enableDamping = true; const loop = t => { U.uTime.value = t / 1000; c.update(); app.draw(); requestAnimationFrame(loop) }; loop(0) }).catch(e => { console.error(e); app.error = String(e.stack || e) })

// Черновик всей деревни: один год, собранный из списка построек. Год в адресе: ?god=1898, точка обзора: ?t=dvor
import './style.css'
import { T, U, bin, image, json, watch } from './core.js'
import village from './village.js'
import { POINTS, Rig } from './camera.js'
import { Meter, Tuner } from './speed.js'
import { start, progress, fail } from './ui.js'
import { MOWN, PEOPLE } from './people.js'
import { NEAR } from '../../персонажи/src/lyudi.js'
import { Crowd } from './crowd.js'
import { ROAD, Teams } from './obozy.js'
import { Choice } from './choice.js'
import { QUESTIONS } from './questions.js'

const q = new URLSearchParams(location.search); const SHOT = q.has('shot'); const READY = Object.keys(__SIZES__).map(Number); const YEAR = READY.find(y => y === +q.get('god')) || READY[0]; const canvas = document.querySelector('#view')
const attrs = { antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT }; const context = canvas.getContext('webgl2', attrs)
if (!context) { fail('Браузер не включил трёхмерную графику. Проверь в настройках браузера, что включено аппаратное ускорение, или открой страницу в Chrome или Edge.'); throw new Error('нет WebGL2') }
const renderer = new T.WebGLRenderer({ canvas, context, ...attrs }); renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.toneMapping = T.NoToneMapping; renderer.info.autoReset = false
const scene = new T.Scene(); const camera = new T.PerspectiveCamera(40, 1, 0.3, 6000)

// видеокарта не приняла программу: запоминаем причину, чтобы показать её словами, а не пустым экраном
let broken = ''; renderer.debug.onShaderError = (gl, program, vs, fs) => { const why = [gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs), gl.getProgramInfoLog(program)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); broken = broken || why || 'без объяснений'; console.error('Программа не собралась:', why) }
canvas.addEventListener('webglcontextlost', () => { if (SHOT) return; document.body.classList.remove('ready'); fail('Видеокарта сбросила картинку. Закрой другие тяжёлые вкладки и обнови страницу.') })

// Оба режима рисуют в полную чёткость экрана. «Плавно»: утверждённый вид. «Красиво»: мазки мельче и гуще, видны волокна дерева, стёкла, цветы.
// Подстройка включается только в «Плавно» и только если кадров меньше тридцати: тогда чуть падает чёткость.
const MODES = { smooth: { maxPixels: 9e6, minScale: 0.6, adapt: true }, beauty: { maxPixels: 9e6, minScale: 1, adapt: false } }
const app = window.app = { T, U, renderer, scene, camera, year: YEAR, years: READY, key: 'smooth', mode: MODES.smooth, tris: 0, lush: 1, points: POINTS, meter: new Meter(renderer.getContext()), tuner: new Tuner(), fly: null }
const thin = v => { if (v !== app.lush) { app.lush = v; app.view.thin(v) } }
app.setMode = k => { app.mode = MODES[k]; app.key = k; app.view.detail(k); if (app.folk) app.folk.near = NEAR[k]; thin(1) }

app.resize = () => {
  const w = innerWidth; const h = innerHeight; const pr = +q.get('pr') || Math.min(devicePixelRatio, Math.sqrt(app.mode.maxPixels / (w * h))) * (app.mode.adapt ? app.tuner.scale : 1); renderer.setPixelRatio(pr); renderer.setSize(w, h, false)
  camera.aspect = w / h; if (!SHOT) camera.fov = 2 * Math.atan(Math.tan(20 * Math.PI / 180) * Math.min(Math.max(1, 1.45 / camera.aspect), 1.9)) * 180 / Math.PI; camera.updateProjectionMatrix(); app.view.size(renderer.domElement.width, renderer.domElement.height)
}
app.draw = () => {
  camera.updateMatrixWorld(); U.uEye.value.copy(camera.position); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / renderer.domElement.height
  renderer.info.reset(); app.meter.begin(); app.view.draw(); app.meter.end(); app.tris = renderer.info.render.triangles; app.calls = renderer.info.render.calls
}
// для снимков: камера в координатах карты (x на восток, y на север, z вверх)
app.look = (p, t, fov = 40) => { camera.position.set(p[0], p[2], -p[1]); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(t[0], t[2], -t[1]); camera.updateProjectionMatrix() }

async function boot () {
  const show = SHOT ? () => {} : progress(); const asks = QUESTIONS[YEAR]; const people = PEOPLE[YEAR] && [...PEOPLE[YEAR], ...(asks?.cast || [])]; const road = people && ROAD[YEAR]; watch((__SIZES__[YEAR] || 14e6) + (people ? __LYUDI__ : 0), show)
  const [pk, plants, rows, near, far, brush, daub, men, clothes, carts] = await Promise.all([bin(`${YEAR}.bin`), bin('trees.bin'), json('postroiki.json'), image(`${YEAR}-near.jpg`), image(`${YEAR}-far.jpg`), image('brush.png'), image('daub.png'), ...(people ? [bin('lyudi.bin'), image('lyudi.jpg')] : []), ...(road ? [bin('obozy.bin')] : [])])
  show(1); if (!SHOT) await new Promise(a => setTimeout(a, 60))
  app.view = await village({ renderer, scene, camera, year: YEAR, pk, plants, rows, maps: { near, far, brush, daub }, dolls: !people, mown: MOWN[YEAR] }); app.land = app.view.land
  if (people) { app.folk = new Crowd(men, clothes, app.land, people, road ? app.teams = new Teams(carts, app.land, pk.head.road, road) : null); app.folk.near = NEAR[app.key]; app.view.join(app.folk); app.cast = app.folk.men }
  app.rig = new Rig(camera, app.land, { edge: pk.head.camera.edge, boxes: pk.head.boxes, trees: pk.head.trees, kinds: plants.head.kinds, fence: pk.head.fence }); if (people) app.rig.folk = [...app.folk.men, ...(road ? app.teams.teams.flatMap(q => [q.horse, q.tail]) : [])]
  app.choice = new Choice(app); if (asks) app.story = asks.make(app)
  document.title = `Деревня N: ${app.view.look.title}`; document.querySelector('#when').textContent = app.view.look.title; app.rig.jump(POINTS[q.get('t')] ? q.get('t') : 'prud'); app.resize(); addEventListener('resize', app.resize); app.view.warm(); app.draw(); if (broken) throw new Error(broken)
}

// шаг времени: камера, вопрос года и то, что за ним следует
app.stage = () => {}; app.tick = dt => { app.rig.update(dt); app.story?.step(dt); app.choice.step(dt) }
const loop = now => {
  const dt = app.meter.tick(now); U.uTime.value = now / 1000; if (app.fly) app.fly(); else app.tick(dt)
  if (app.mode.adapt && !app.still && !document.hidden && app.tuner.step(dt, app.meter.ms, app.mode.minScale)) { thin(app.tuner.grass); app.resize() }
  app.draw(); app.hear && app.hear(); app.onFrame && app.onFrame(now); requestAnimationFrame(loop)
}
app.ready = boot(); app.ready.then(() => { document.body.classList.add('ready'); if (SHOT) return; start(app, app.rig, POINTS[q.get('t')] ? q.get('t') : 'prud'); requestAnimationFrame(loop) }).catch(e => { console.error(e); app.error = String(e.stack || e); if (broken) fail('Видеокарта не приняла часть рисунка. Скопируй строку ниже и пришли её в ветку «Движок».', `${app.meter.name}: ${broken}`.slice(0, 900)); else fail(`Не получилось собрать деревню: ${e.message}. Обнови страницу.`) })

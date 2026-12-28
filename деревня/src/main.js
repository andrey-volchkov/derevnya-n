// Черновик всей деревни: один год, собранный из списка построек. Год в адресе: ?god=1898, точка обзора: ?t=dvor
// Следующий год собирается на этой же странице, пока камера в небе: raise его строит, enter ставит на место прежнего, сам переход в perehod.js
import './style.css'
import { T, U, bin, image, json, watch } from './core.js'
import village, { PAGE, SOLID_F } from './village.js'
import { POINTS, Rig } from './camera.js'
import { Meter } from './speed.js'
import { opening, start, progress, fail } from './ui.js'
import { draft, look } from './years.js'
import { Entry, font } from './kraska.js'
import { MOWN, PEOPLE } from './people.js'
import { things } from './veshchi.js'
import { parad } from './parad.js'
import { NEAR } from '../../персонажи/src/lyudi.js'
import { Crowd } from './crowd.js'
import { FIELD, ROAD, Teams } from './obozy.js'
import { Choice } from './choice.js'
import { QUESTIONS } from './questions.js'
import { LIFE } from './melochi.js'
import { Carry, Veil } from './podvizh.js'
import { Nebo } from './nebo.js'
import { planted, remember, trails } from './pamyat.js'
import { Perehod } from './perehod.js'
import { OAK } from './oblet.js'
import { Kino } from './kino.js'
import { Page } from './stranica.js'
import { Nachalo } from './nachalo.js'
import { hand } from './chernila.js'
import { Chas } from './chas.js'
import { DRAFTS } from './svet.js'
import { krony } from './krony.js'
import { Mazok } from './mazok.js'
import { BEREG, VOZDUH, bereg, sady } from './bereg.js'

const q = new URLSearchParams(location.search); const VID = new Set((q.get('vid') || '').replace('bereg', 'bereg,zelen').split(',')); const SHOT = q.has('shot'); const READY = Object.keys(__SIZES__).map(Number); const YEAR = READY.find(y => y === +q.get('god')) || READY[0]; if (VID.has('zelen')) { const y = VOZDUH(look(1898)); draft({ 1898: VID.has('bereg') ? { ...y, points: { ...y.points, prud: BEREG } } : y }) } if (q.has('svet')) draft(DRAFTS); const canvas = document.querySelector('#view')
const PLACE = POINTS[q.get('t')] ? q.get('t') : 'prud'; const face = look(YEAR); const LINE = face.line || 'Деревня N'; const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches
// фильм открывается с первого года: чёрный экран вместо неба (nachalo.js). Со ссылки на точку обзора или сразу на вопрос его нет
const ON = q.has('dalshe') || q.has('proba'); const PLAIN = !SHOT && !ON && !q.has('t') && !q.has('vybor'); const FIRST = PLAIN && YEAR === 1800 && !CALM; opening(YEAR, LINE, face.cream, FIRST)
const attrs = { antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT }; const context = canvas.getContext('webgl2', attrs)
if (!context) { fail('Браузер не включил трёхмерную графику. Проверь в настройках браузера, что включено аппаратное ускорение, или открой страницу в Chrome или Edge.'); throw new Error('нет WebGL2') }
const renderer = new T.WebGLRenderer({ canvas, context, ...attrs }); renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.toneMapping = T.NoToneMapping; renderer.info.autoReset = false
const camera = new T.PerspectiveCamera(40, 1, 0.3, 6000)

// видеокарта не приняла программу: запоминаем причину, чтобы показать её словами, а не пустым экраном
let broken = ''; renderer.debug.onShaderError = (gl, program, vs, fs) => { const why = [gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs), gl.getProgramInfoLog(program)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); broken = broken || why || 'без объяснений'; console.error('Программа не собралась:', why) }
canvas.addEventListener('webglcontextlost', () => { if (SHOT) return; document.body.classList.remove('ready'); fail('Видеокарта сбросила картинку. Закрой другие тяжёлые вкладки и обнови страницу.') })

// Вид один, самый подробный, в полную чёткость экрана. Режим «Плавно» Андрей убрал 23 декабря 2026. Под слабый компьютер страница сама не подстраивается. scale: доля чёткости, её меняет только проверка скорости
const LOOK = 'beauty'; const MOST = 9e6      // самое большое число точек на экране
const app = window.app = { calm: CALM, T, U, renderer, scene: null, camera, year: YEAR, years: READY, scale: 1, tris: 0, points: POINTS, meter: new Meter(renderer.getContext()), fly: null }

app.resize = () => {
  const w = innerWidth; const h = innerHeight; const pr = +q.get('pr') || Math.min(devicePixelRatio, Math.sqrt(MOST / (w * h))) * app.scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false)
  camera.aspect = w / h; if (!SHOT) app.lens(); app.view.size(renderer.domElement.width, renderer.domElement.height); app.both?.size(renderer.domElement.width, renderer.domElement.height)
}
// угол объектива в градусах при обычном экране, на узком шире. Обычный 40, фильм года берёт и меньше (kino.js)
let lens = 40; app.wide = 40; app.lens = (f = lens) => { app.angle = lens = f; camera.fov = 2 * Math.atan(Math.tan(f * Math.PI / 360) * Math.min(Math.max(1, 1.45 / camera.aspect), 1.9)) * 180 / Math.PI; camera.updateProjectionMatrix() }
// wide: обычный угол этого года (lens в years.js). У года со своим углом камера приходит к нему сама, а на вопросе чуть раскрывается, чтобы вошли все места
app.ease = dt => { if (app.wide === 40) return; const to = document.body.classList.contains('asking') ? 40 : app.wide; if (Math.abs(to - lens) > 0.01) app.lens(lens + (to - lens) * (1 - Math.exp(-dt * 0.9))) }
app.draw = () => {
  camera.updateMatrixWorld(); U.uEye.value.copy(camera.position); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / renderer.domElement.height
  renderer.info.reset(); app.meter.begin(); (app.both || app.view).draw(); app.meter.end(); app.tris = renderer.info.render.triangles; app.calls = renderer.info.render.calls
}
// для снимков: камера в координатах карты (x на восток, y на север, z вверх)
app.look = (p, t, fov = 40) => { camera.position.set(p[0], p[2], -p[1]); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(t[0], t[2], -t[1]); camera.updateProjectionMatrix() }

// одежда у каждого года своя, поэтому и файл жителей свой; 1898-й был первым, у него имя без года. В августе 1837-го, в мае 1861-го и в апреле 1873-го ходят в том же, в чём в мае 1800-го, а в октябре 1886-го уже холодно, достали зимнее
const folkOf = year => ({ 1898: 'lyudi', 1837: 'lyudi-1800', 1861: 'lyudi-1800', 1873: 'lyudi-1800', 1886: 'lyudi-1812' })[year] || 'lyudi-' + year
// жители года: свои, гонимый гусем и те, кого ведёт рассказ
const people = year => { const life = LIFE[year]; return PEOPLE[year] && [...PEOPLE[year], ...(life?.chase ? [{ ...life.chase.who, way: life.chase.way, tale: true }] : []), ...(QUESTIONS[year]?.cast || [])] }
// список построек. 1873-й и 1886-й собраны по новой карте «Деревни», остальные годы по прежней: чужой список прячет в них стога и сараи
const rowsOf = year => year === 1873 || year === 1886 ? 'postroiki-1873.json' : 'postroiki.json'
// файлы: общие для всех лет загружаем один раз, а год целиком можно попросить заранее
const kept = {}; const keep = (name, get) => kept[name] ??= get(name); const parcels = {}
app.load = year => parcels[year] ??= Promise.all([bin(`${year}.bin`), keep('trees.bin', bin), keep(rowsOf(year), json), image(`${year}-near.jpg`), image(`${year}-far.jpg`), keep('brush.png', image), keep('daub.png', image), LIFE[year] ? keep('zhivnost.bin', bin) : null, keep('veshchi.bin', bin), ...(PEOPLE[year] ? [bin(folkOf(year) + '.bin'), image(folkOf(year) + '.jpg')] : [null, null]), PEOPLE[year] && ROAD[year] ? keep('obozy.bin', bin) : null]).catch(e => { delete parcels[year]; throw e })

/** собрать год. pause: отдать кадр, если на экране в это время что-то показывают. apart: прежний год остаётся в кадре */
async function raise (year, pause = null, apart = false) {
  const [pk, trees, rows, near, far, brush, daub, beasts, goods, men, clothes, carts] = await app.load(year); delete parcels[year]; const plants = VID.has('zelen') ? krony(trees) : trees; const life = LIFE[year]; const list = people(year); const road = list && ROAD[year]; const asks = QUESTIONS[year]; const scene = new T.Scene(); const dressed = parad(pk, (list || []).filter(p => p.way).map(p => p.way)); pk.head.trees.oak2.find(t => Math.hypot(t[0] - OAK[0], t[1] - OAK[1]) < 1)[3] *= look(year).oak
  const view = await village({ renderer, scene, camera, year, pk, plants, rows, maps: { near, far, brush, daub }, dolls: !list, mown: MOWN[year], life, beasts, goods, things: [...things(year), ...dressed], trails: trails(year), planted: [...planted(year), ...(VID.has('zelen') ? sady(pk) : [])], pause, apart }); view.detail(LOOK); if (VID.has('mazok')) view.mazok = new Mazok(); if (VID.has('zelen')) U.uCalm.value = 1; if (VID.has('bereg')) { scene.add(...bereg(view.land));   } const { land } = view
  const w = { year, scene, view, land, goods, folk: null, teams: null, plough: null, veil: null, cast: null, ground: { edge: pk.head.camera.edge, boxes: pk.head.boxes, trees: pk.head.grove ? Object.fromEntries([...new Set([...Object.keys(pk.head.trees), ...Object.keys(pk.head.grove)])].map(k => [k, [...pk.head.trees[k] || [], ...pk.head.grove[k] || []]])) : pk.head.trees, kinds: plants.head.kinds, fence: pk.head.fence } }
  if (list) {
    const fields = [FIELD[year]].flat().filter(Boolean)
    w.folk = new Crowd(men, clothes, land, list, road ? w.teams = new Teams(carts, land, pk.head.road, road) : null, road && fields.length ? w.plough = new Teams(carts, land, [...fields[0].way, fields[0].way[0]], [{ bare: true, to: 1, at: 0, duga: '#8d7350', ...fields[0] }], true) : null); w.folk.near = NEAR[LOOK]; view.join(w.folk); w.cast = w.folk.men
    // вещи, которые двигаются: портрет на плечах и всё, что понадобится рассказу года
    if (life?.carry || asks?.things) w.veil = new Veil(land, SOLID_F); if (life?.carry) w.folk.tale = new Carry(goods, w.veil, w.folk, life.carry)
    if (w.veil) scene.add(...w.veil.meshes)
  }
  return w
}
/** поставить собранный год на место прежнего */
function enter (w) {
  const { ground, ...rest } = w; Object.assign(app, rest); if (app.rig) app.rig.settle(w.land, ground); else app.rig = new Rig(camera, w.land, ground); const f = look(w.year); app.rig.own = f.points; app.wide = f.lens || 40; if (w.folk) app.rig.folk = [...w.folk.men, ...(w.teams ? w.teams.teams.flatMap(q => [q.horse, q.tail]) : [])]
  if (app.choice) { app.choice.renew(); app.nebo.renew(); app.chas.renew() } else { app.choice = new Choice(app); app.nebo = new Nebo(app); app.chas = new Chas(app); app.chas.step(0) } const had = app.veil?.meshes.length; app.story = QUESTIONS[w.year]?.make(app) || null; for (const q of app.veil?.meshes.slice(had) || []) app.scene.add(q)
  app.answered = false; document.title = `Деревня N: ${look(w.year).title}`
}
// кадр, который отдаёт сборка
const breaths = []; const pause = () => new Promise(done => breaths.push(done))
/** следующий год, пока камера в небе: собрать, прогреть, поставить, прежний разобрать. apart: прежний отдаём, его ещё показывают рядом с новым (oblet.js) */
app.turn = async (year, ready = () => true, apart = false) => {
  const w = await raise(year, pause, apart); w.view.size(renderer.domElement.width, renderer.domElement.height); await w.view.warm(pause); while (!ready()) await pause()
  const old = app.view; enter(w); if (apart) return old; await pause(); old.gone(); app.tidy?.()
}

async function boot () {
  const show = SHOT ? () => {} : progress(); watch((__SIZES__[YEAR] || 14e6) + (PEOPLE[YEAR] ? __LYUDI__[YEAR] : 0) + (LIFE[YEAR] ? __ZVERI__ : 0), show); await app.load(YEAR); show(1); watch(1, () => {}); if (!SHOT) await new Promise(a => setTimeout(a, 60))
  enter(await raise(YEAR)); app.leap = new Perehod(app); app.kino = new Kino(app); app.page = new Page(app); app.rig.jump(PLACE); if (!PLAIN) app.lens(app.wide); app.resize(); addEventListener('resize', () => { app.resize(); app.entry?.resize() })
  // год в небе: только при обычном входе. Со ссылки на точку обзора или сразу на вопрос его нет
  if (FIRST) { await Promise.all([font(), hand()]); app.start = new Nachalo(app) } else if (PLAIN) { await font(); app.entry = new Entry(app, LINE, face.cream, !app.calm && app.kino.has()) }
  app.view.warm(); app.draw(); if (broken) throw new Error(broken)
}

const FALL = new T.Vector3(0.55, -1.25, 0.3)      // куда и как быстро несёт снег, метров в секунду; лепестки медленнее. app.wind: свой ветер у перехода (sad.js)
// шаг времени: камера, вопрос года и то, что за ним следует
// что сейчас идёт само и ждёт только «дальше» или «Пропустить»: начало или живая страница
app.playing = () => app.start?.on ? app.start : app.page.busy ? app.page : null
app.stage = () => {}; app.chose = key => { remember(app.year, key); app.chant?.('out', app.year === 1898 ? 3 : 1) }; app.tick = dt => { for (const f of breaths.splice(0)) f(); PAGE.uEdge.value += ((app.leap.on || app.nebo.on || app.kino.on ? 0 : 1) - PAGE.uEdge.value) * (1 - Math.exp(-dt * 3)); U.uDrop.value.addScaledVector(app.wind || FALL, app.wind ? dt : dt * (1 - 0.62 * Math.min(U.uPetal.value, 1))); if (app.entry && !app.entry.step(dt)) app.entry = null; if (app.leap.on) { app.leap.move(dt); app.chas.step(dt); return } if (app.start?.on) app.start.move(dt); else if (app.kino.on) app.kino.move(dt); else if (app.page.on) app.page.move(dt); else if (app.nebo.on) app.nebo.move(dt); else { app.chas.sway(dt); app.rig.update(dt); app.ease(dt) } app.nebo.step(dt); app.chas.step(dt); app.leap.step(dt); app.story?.step(dt); app.choice.step(dt) }
const loop = now => {
  const dt = app.meter.tick(now); U.uTime.value += dt;      // часы деревни идут тем же шагом, что и камера: случилась заминка, все постояли, а не прыгнули вперёд
  if (app.fly) app.fly(); else app.tick(dt)
  app.draw(); app.hear && app.hear(); app.onFrame && app.onFrame(now); requestAnimationFrame(loop)
}
app.ready = boot(); app.ready.then(() => { document.body.classList.add('ready'); if (SHOT) return; start(app, app.rig, PLACE); if (ON) { app.answered = true; app.stage('free'); app.leap.ready() } requestAnimationFrame(loop) }).catch(e => { console.error(e); app.error = String(e.stack || e); if (broken) fail('Видеокарта не приняла часть рисунка. Скопируй строку ниже и пришли её в ветку «Движок».', `${app.meter.name}: ${broken}`.slice(0, 900)); else fail(`Не получилось собрать деревню: ${e.message}. Обнови страницу.`) })

// Заколоченная изба: из 1886 года в август 1898-го. Крайняя изба, чьи хозяева уехали в Сибирь, стоит с забитым окном, на закате сквозь щели бьёт свет. Камера подходит, протискивается под сорвавшейся доской в пустую тёмную комнату,
// и пока она идёт к другому окну, проходят одни сутки: закат гаснет, по полу ползёт лунный свет, светает, солнце входит в окно сверху и клонится к вечеру. Потом доски падают, и из окна видно жатву под тем же вечерним солнцем.
// Держится только на том, что есть при любых ответах: изба з9 пуста с 1887 года и стоит забитой и в 1898-м (veshchi.js, NAILED). Темнота здесь это сама комната, поверх кадра ничего не лежит.
// Комната одна на оба года (prep/veshchi.py, izba_pustaya): сперва она внутри избы, а когда новый год собран, её переносят к полю, и второе окно открывается уже туда. Пока камера внутри, рисуется только комната, поэтому новый год собирается без заминок.
// Не успел собраться: камера ждёт, солнце почти стоит, в лучах плывёт пыль.
//   PAIRS['1886-1898'] = { by: 'izba' } в perehod.js
import { T, U, V, dressed, garb, mat, programs, smooth, still, twin, wear } from './core.js'
import { EMPTY } from './chas.js'
import { Sign } from './kraska.js'
import { Piece } from './podvizh.js'
import { KINO } from './siyanie.js'
import { NAILED } from './veshchi.js'
import { SOLID_F } from './village.js'
import { Techenie } from './techenie.js'
import { look } from './years.js'

// Секунды. IN: камера в комнате, снаружи ничего не видно; HOLD: здесь ждём новый год; FALL: падает первая доска; OUT: камера в окне; END: конец
const IN = 10.3; const HOLD = 19.6; const FALL = 20.7; const END = 32
// Комната, метры: глубина, середина окон над полом, их полширины и полвысоты; те же числа в prep/veshchi.py, ROOM
const D = 5.4; const MID = 1.35; const WIDE = 0.32; const TALL = 0.50; const LONG = 0.52; const OWN = 30      // LONG: половина доски; OWN: слой, на котором лежит комната
// где стоит комната: первое окно или второе (true) в этой точке карты, высота от земли до его середины, куда смотрит вперёд, градусы против часовой от востока
const HOME = { at: [23.906, 115.364], h: 4.5, flat: true, deg: 146 }; const FIELD = { at: [211, -9], h: 2.65, deg: 160, far: true }
// камера в осях комнаты: секунда, откуда [вперёд, влево, вверх], куда, угол
const WAY = [
  [0, [-13.4, -11.9, 1.75], [1.7, -0.7, 3.4], 38], [5.2, [-7.6, -4.6, 1.25], [1, 0.1, 2.1], 40], [8.6, [-2.4, -0.25, 0.95], [4, 0, 1.35], 44], [9.9, [-0.10, 0, 1.135], [5.4, 0, 1.12], 48], [11.6, [0.50, 0.02, 1.42], [5.4, 0.12, 0.62], 52],
  [HOLD, [1.95, -0.10, 1.46], [5.4, 0.02, 0.92], 50], [21.8, [3.5, 0, 1.30], [9, 0, 1.30], 46], [23.4, [5.45, 0, 1.25], [14, 0, 1.30], 45], [26, [8.4, 0.1, 1.6], [22, 0.3, 2.3], 43], [END, [14.4, 0.5, 2.8], [34, 1, 5.2], 40]
]
// доски на втором окне: вверх от середины, наклон, модель, полширины
const DOOR = -0.22      // плоскость первого окна
const BOARDS = [[-0.41, 0.012, 'doska_a', 0.082], [-0.205, -0.02, 'doska_b', 0.087], [0.005, 0.016, 'doska_a', 0.082], [0.21, -0.012, 'doska_b', 0.087], [0.415, 0.02, 'doska_a', 0.082]]

// Свет во втором окне, одни сутки подряд, секунды те же, что у камеры. az вправо от того, куда смотрим, el над землёй, k сила луча; c его цвет, sky светлота неба за досками. Окно смотрит на запад: утром в нём только серый рассвет, солнце приходит сверху после полудня.
// С места на место (закат, луна, солнце) свет переставляем, пока k = 0. Последняя строка это вечер жатвы, доски падают уже при нём
const DAY = [
  [0, 7, 6, 1, [6.4, 3.1, 1.0], [1, 0.66, 0.34]], [9.4, 7, 5, 1, [6.4, 3.1, 1.0], [1, 0.62, 0.30]], [12.2, 8, 1.5, 0, [5.2, 1.7, 0.7], [0.20, 0.14, 0.22]],
  [12.3, -13, 33, 0, [2.3, 3.0, 4.2], [0.19, 0.14, 0.22]], [13.6, -9, 31, 0.44, [2.3, 3.0, 4.2], [0.17, 0.20, 0.28]], [15.1, -4, 28.5, 0, [2.3, 3.0, 4.2], [0.36, 0.38, 0.44]],
  [15.2, -30, 45, 0, [5.0, 4.5, 3.5], [0.38, 0.40, 0.45]], [17.0, -15, 37, 0.85, [5.4, 4.6, 3.2], [0.98, 0.92, 0.80]], [19.2, 13, 19, 1, [6.2, 4.2, 2.0], [1, 0.80, 0.52]], [21.2, 26, 9, 1, [6.6, 3.9, 1.5], [1, 0.72, 0.39]]
]
const SUTKI = new Techenie(DAY.map(([t, az, el, k, c, sky]) => [t, { uShade: [az, el, k], c, sky }]))      // под именем uShade течение ведёт числа как есть, без поправки на глаз

const PUT = 'uniform mat4 uPut; vec3 spot(vec3 p) { return (uPut * vec4(p, 1.)).xyz; } vec3 way(vec3 p) { return mat3(uPut) * p; }'
// за окном так светло, что вместо улицы видно одно сияние. Доска падает, глаз привыкает, и сияние расходится
const CARD_V = `in vec3 position; ${PUT} out vec2 vQ; out vec3 vP; void main() { vQ = position.yz; vP = spot(position); gl_Position = sunk(projectionMatrix * viewMatrix * vec4(vP, 1.)); }`
const CARD_F = 'uniform vec4 uCard; in vec2 vQ; in vec3 vP; out vec4 o; void main() { if (hid(vP)) discard; vec3 k = texture(uDaub, vQ * vec2(.5, .8)).rgb; o = vec4(uCard.rgb * (.86 + .28 * k.r) * mix(.80, 1.08, smoothstep(-1., 1., vQ.y - 1.35)), uCard.a); }'
// зарево вокруг окна: пыль в воздухе между нами и светом
const HAZE_V = `in vec3 position; ${PUT} out vec2 vQ; out vec3 vP; out float vN; void main() { vQ = vec2(position.y, position.z - ${MID}); vec3 P = vP = spot(position); vN = smoothstep(.25, 1.6, distance(uEye, P)); gl_Position = sunk(projectionMatrix * viewMatrix * vec4(P, 1.)); }`
const HAZE_F = 'uniform vec4 uAir; in vec2 vQ; in vec3 vP; in float vN; out vec4 o; void main() { if (hid(vP)) discard; float d = length(vQ * vec2(1., .82)); o = vec4(uAir.rgb * uAir.a * vN * (.62 * exp(-d * d * 3.4) + .20 * exp(-d * 1.7)) * smoothstep(2.1, 1.2, d) * (.88 + .24 * texture(uDaub, vQ * .35 + uTime * .006).g), 0.); }'
// луч: тонкая полоса от щели до пола или стены. Из какой точки окна он вышел, решает случай; доска на этом месте его гасит
const SEED = `vec2 hole(vec3 r) { return vec2((r.x * 2. - 1.) * ${WIDE}, (r.y * 2. - 1.) * ${TALL.toFixed(2)}); } vec3 from(vec2 a) { return vec3(uOkno.xyz) + vec3(uOknoN.y, 0., -uOknoN.x) * a.x + vec3(0., a.y, 0.); }
float reach(vec3 S) { vec3 q = S - spot(vec3(0.)); vec3 F = way(vec3(1., 0., 0.)), L = way(vec3(0., 1., 0.)); float a = dot(uSun, F), b = dot(uSun, L), y = dot(q, L), t = dot(q, F) / max(a, .02); t = min(t, q.y / max(uSun.y, .01)); return min(t, (b > 0. ? y + 2.2 : 2.2 - y) / max(abs(b), .02)); }`
const RAY_V = `uniform float uRays2; ${PUT} ${SEED} out vec3 vQ, vP; out float vS; void main() { int k = gl_VertexID; vec2 c = vec2(k == 1 || k == 2 ? 1. : 0., k > 1 ? 1. : -1.); vec3 r = h13(float(gl_InstanceID) * 1.37 + 11.); vec2 a = hole(r); float v = gate(a, .012) * uRays2; vQ = vP = vec3(0.); vS = 0.; if (v < .03) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 S = from(a), d = -uSun; float L = reach(S); vec3 P = S + d * L * c.x, E = normalize(uEye - P), Y = normalize(cross(E, d)); P += Y * c.y * (.010 + .022 * r.z + .008 * L * c.x); vQ = vec3(c.x * L, c.y, r.z); vS = v; vP = P; gl_Position = sunk(projectionMatrix * viewMatrix * vec4(P, 1.)); }`
const RAY_F = 'uniform vec4 uAir; in vec3 vQ, vP; in float vS; out vec4 o; void main() { if (hid(vP)) discard; float dust = texture(uDaub, vec2(vQ.x * .55 + uTime * .035, vQ.z * 7.)).r; float a = (1. - vQ.y * vQ.y) * smoothstep(0., .25, vQ.x) * exp(-vQ.x * .26) * (.45 + 1.1 * dust); o = vec4(uAir.rgb * a * vS * .115, 0.); }'
// пылинки: видны, только пока попадают в луч
const MOTE_V = `uniform float uRays2; ${PUT} ${SEED} out vec2 vQ; out vec3 vP; out float vS; void main() { int k = gl_VertexID; vP = vec3(0.); vQ = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); vec3 r = h13(float(gl_InstanceID) * 2.71 + 3.), q = h13(float(gl_InstanceID) * 5.13 + 7.); vec2 a = hole(r) * 1.15; vec3 S = from(a); vec3 P = S - uSun * reach(S) * q.x + vec3(sin(uTime * (.21 + .2 * q.y) + q.z * 40.), sin(uTime * (.17 + .15 * q.z) + q.x * 40.) * .8, cos(uTime * (.19 + .2 * q.x) + q.y * 40.)) * .11;
  vS = crack(P) * uRays2 * (.35 + .65 * q.z) * (.7 + .3 * sin(uTime * (1.3 + 2. * q.y) + q.x * 60.)); vec3 E = uEye - P; float d = length(E); vS *= smoothstep(.22, .7, d); if (vS < .02) { gl_Position = vec4(2., 2., 2., 1.); return; } E /= d; vec3 X = normalize(cross(vec3(0., 1., 0.), E)), Y = cross(E, X); P += (X * vQ.x + Y * vQ.y) * max(.0028 + .0042 * q.y * q.y, uPx * d * 1.1); vP = P; gl_Position = sunk(projectionMatrix * viewMatrix * vec4(P, 1.)); }`
const MOTE_F = 'uniform vec4 uAir; in vec2 vQ; in vec3 vP; in float vS; out vec4 o; void main() { if (hid(vP)) discard; float d = dot(vQ, vQ); if (d > 1.) discard; o = vec4(uAir.rgb * vS * (1. - d) * .85, 0.); }'
// первое окно, пока смотрим с улицы: чёрный проём. Рисуется раньше всего и не даёт избе показать в нём свои стены
const HOLE_V = `in vec3 position; ${PUT} void main() { gl_Position = projectionMatrix * viewMatrix * vec4(spot(position), 1.); }`; const HOLE_F = 'out vec4 o; void main() { o = vec4(.035, .030, .040, 1.); }'
const ADD = { depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }

const val = v => ({ value: v }); const RAD = Math.PI / 180; const UP = V(0, 1, 0)
const crowd = n => { const g = new T.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3)); g.instanceCount = n; return g }
const sheet = (x, y0, y1, z0, z1) => { const g = new T.BufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new T.BufferAttribute(new Float32Array([x, y0, z0, x, y1, z0, x, y1, z1, x, y0, z1]), 3)); return g }

/** пустая комната со своим светом: солнце года в неё не попадает, только то, что идёт сквозь доски */
class Komnata {
  constructor (goods) {
    const u = this.u = {
      uSun: val(V(0, 1, 0)), uSunC: val(V(0, 0, 0)), uSkyC: val(V(0, 0, 0)), uLowC: val(V(0, 0, 0)), uHaze: val(V(1e5, 1, 0)), uAura: val(new T.Vector4(0, 0, 0, 20)), uThru: val(0), uGloom: val(0), uSnow: val(0), uLamp: val(0), uMoist: val(0), uClear: val(0), uClip: val(-1e4), uMist: val(new T.Vector4(0, 1, 0, 0)), uWall: val(new T.Vector4()), uGate: val(new T.Vector4()),
      uFires: val(2), uFireP: val([0, 1, 2, 3].map(() => new T.Vector4())), uFireC: val([0, 1, 2, 3].map(() => V(0, 0, 0))), uFireK: val([0, 1, 2, 3].map(() => new T.Vector4(0.5, 0, 0, 0))),
      uOkno: val(new T.Vector4()), uOknoN: val(new T.Vector4()), uDoski: val(BOARDS.map(([z, a, , w]) => new T.Vector4(0, z, a, w))), uPut: val(new T.Matrix4()), uCard: val(new T.Vector4(1, 1, 1, 1)), uGlaz: val(new T.Vector4()), uVhod: val(new T.Vector4()), uAir: val(new T.Vector4()), uRays2: val(1)
    }
    const veil = { n: 0, solidF: SOLID_F, spots: [], meshes: [] }; const lit = m => { m.material.defines = { IZBA: 1 }; Object.assign(m.material.uniforms, u) }
    const piece = (name, air) => { const q = new Piece(goods, name, veil, null, air); lit(q.mesh); q.hand.forEach(lit); return q }; this.room = piece('izba_pustaya', false); this.boards = BOARDS.map(([z, a, name]) => ({ q: piece(name, true), y: 0, z, a, out: 0, spin: 0 }))
    const own = (g, v, f, more, order) => { const m = still(g, mat(v, f, { uniforms: u, defines: { IZBA: 1 }, ...more }), order); m.frustumCulled = false; return m }
    this.card = own(sheet(D + 0.45, -1.6, 1.6, 0.1, 2.7), CARD_V, CARD_F, { transparent: true, depthWrite: false }, 86); this.air = [own(crowd(520), RAY_V, RAY_F, ADD, 87), own(crowd(700), MOTE_V, MOTE_F, ADD, 88), own(sheet(D - 0.30, -2.2, 2.2, -0.4, 2.5), HAZE_V, HAZE_F, ADD, 89)]
    this.hole = own(sheet(DOOR, -WIDE - 0.02, WIDE + 0.02, MID - TALL - 0.02, MID + TALL + 0.02), HOLE_V, HOLE_F, {}, -1000)
    this.meshes = [this.hole, this.room.mesh, ...this.boards.map(b => b.q.mesh), this.card, ...this.air]; for (const m of this.meshes) m.traverse(o => o.layers.set(OWN)); this.f = V(1, 0, 0); this.l = V(0, 0, -1); this.o = V(0, 0, 0)
  }
  /** поставить: at точка пола под первым окном */
  put (scene, at, deg) {
    const a = deg * RAD; const { f, l, o, u } = this; f.set(Math.cos(a), 0, -Math.sin(a)); l.set(-Math.sin(a), 0, -Math.cos(a)); o.copy(at); u.uPut.value.set(f.x, l.x, 0, o.x, 0, 0, 1, o.y, f.z, l.z, 0, o.z, 0, 0, 0, 1); this.room.pose(o, f, l, UP); const w = this.spot(D + 0.17, 0, MID); u.uOkno.value.set(w.x, w.y, w.z, WIDE); u.uOknoN.value.set(f.x, f.z, TALL, LONG); const d = this.spot(DOOR, 0, MID); u.uVhod.value.set(d.x, d.y, d.z, WIDE + 0.02); this.nail(); scene.add(...this.meshes)
  }
  spot (x, y, z, out = V(0, 0, 0)) { return out.copy(this.o).addScaledVector(this.f, x).addScaledVector(this.l, y).addScaledVector(UP, z) }
  /** камера ещё на улице: глубина плоскости первого окна в любой точке экрана это A·x + B·y + C */
  outside (on, camera) {
    this.hole.visible = on; const g = this.u.uGlaz.value; g.w = on ? 1 : 0; if (!on) return; const n = this.f; const p = this.spot(DOOR, 0, MID); const z = (x, y) => { const d = V(x, y, 0.5).unproject(camera).sub(camera.position); return camera.position.clone().addScaledVector(d, p.clone().sub(camera.position).dot(n) / d.dot(n)).project(camera).z }
    const c = z(0, 0); g.x = (z(0.5, 0) - c) * 2; g.y = (z(0, 0.5) - c) * 2; g.z = c
  }
  /** доски там, где они сейчас висят */
  nail () { const { f, l, u } = this; this.boards.forEach((b, i) => { const c = Math.cos(b.a); const s = Math.sin(b.a); const L = V(0, 0, 0).addScaledVector(l, c).addScaledVector(UP, s); const N = V(0, 0, 0).addScaledVector(l, -s).addScaledVector(UP, c); b.q.pose(this.spot(D + 0.19 + b.out, b.y, MID + b.z), f, L, N); u.uDoski.value[i].set(b.y, b.z, b.a, b.z < -1.4 ? 0 : BOARDS[i][3]) }) }
  /** солнце: az вправо от того, куда смотрим, el над землёй, k сила, c цвет; open: насколько окно открыто */
  shine ({ az, el, k, c, sky }, open) {
    const { u, f, l } = this; const a = az * RAD; const e = el * RAD; const S = u.uSun.value.set(0, Math.sin(e), 0).addScaledVector(f, Math.cos(e) * Math.cos(a)).addScaledVector(l, -Math.cos(e) * Math.sin(a)); u.uSunC.value.set(...c).multiplyScalar(k); const top = Math.max(...c); const hue = c.map(x => x / top); const cold = 0.6 + 0.4 * (1 - k)
    u.uSkyC.value.set(0.070 * cold + 0.08 * k * hue[0] + 0.10 * sky[0], 0.080 * cold + 0.08 * k * hue[1] + 0.10 * sky[1], 0.125 * cold + 0.08 * k * hue[2] + 0.10 * sky[2]); u.uLowC.value.set(0.040 + 0.18 * k * hue[0] + 0.05 * sky[0], 0.041 + 0.16 * k * hue[1] + 0.05 * sky[1], 0.056 + 0.13 * k * hue[2] + 0.05 * sky[2])
    // куда упал свет, оттуда комнату и освещает: пол, печь или стена
    const w = V(0, 0, 0).copy(u.uOkno.value); const n = Math.cos(e) * Math.cos(a); const side = Math.abs(Math.cos(e) * Math.sin(a)); const t = Math.min((MID - 0.1) / Math.max(S.y, 0.02), (D - 0.5) / n, 2.0 / Math.max(side, 0.02)); const P = w.addScaledVector(S, -t); u.uFireP.value[0].set(P.x, P.y + 0.25, P.z, k * (0.22 + 0.60 * open)); u.uFireC.value[0].set(c[0] * 0.24, c[1] * 0.20, c[2] * 0.17)
    const lum = Math.max(...sky); const q = this.spot(D - 0.35, 0, MID); u.uFireP.value[1].set(q.x, q.y, q.z, 0.06 + 0.10 * lum + 0.22 * open); u.uFireC.value[1].set(...sky); u.uCard.value.set(...sky, u.uCard.value.w); u.uAir.value.set(hue[0], hue[1], hue[2], Math.max(k, 0.35 * lum * (1 - k)) * (0.30 + 0.45 * open)); u.uRays2.value = k
  }
  gone () { for (const q of [this.room, ...this.boards.map(b => b.q)]) q.gone(); for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose() } }
}

export class Izba {
  constructor (app, year) {
    const { view, camera } = app; this.app = app; this.year = year; this.face = look(year); this.t = 0; this.wait = 0; this.age = 0; this.rate = 1; this.place = null; this.fell = false; this.lens0 = app.angle || 40; this.near0 = camera.near; this.cues = [[0.5, 'izba'], [FALL - 0.15, 'doska'], [23, 'zhatva']]
    // прежний кадр тает, под ним уже изба на закате (kadry.js). Пока видеокарта собирает комнату, он стоит
    app.draw(); app.kadry.keep(); app.kadry.left = 1e9; app.kino.back(); this.old = { view, garb: garb() }; wear(twin(this.old.garb)); view.empty = true; if (app.teams) app.teams.hush = true; const { story } = app; for (const q of [story?.voz, story?.hat, ...story?.carts || []]) q?.hide?.()
    const room = this.room = new Komnata(app.goods); this.stand(HOME, view.scene); this.mist = U.uMist.value.clone(); U.uMist.value.set(0, 1, 0, 0)
    for (const q of app.chas.homes || []) if (EMPTY.test(q.h.id)) { q.most = q.k = 0; app.chas.ogni.light(q.h, 0) }      // хозяева уехали, огня в этом окне больше нет
    const veil = { n: 0, solidF: SOLID_F, spots: [], meshes: [] }; this.shut = NAILED.map(([name, x, y, h]) => { const q = new Piece(app.goods, name, veil, null, true); view.scene.add(q.mesh); return q.pose(V(x, h, -y), room.f.clone().negate(), room.l.clone().negate(), UP) })
    dressed(this.old.garb, () => { evening(view) }); app.both = this; document.body.classList.add('up', 'leap'); app.music?.(year, 'in'); app.sound?.turn(year); app.zvuk?.scene('perehod'); this.look(0); this.light(0)
    view.window(V(24.03, HOME.h, -115.28), room.f, WIDE + 0.02, TALL + 0.02, -0.10)      // рамы со стёклами в этом окне больше нет
    const all = [view.holed()]; for (const m of [...room.meshes, ...this.shut.map(q => q.mesh)]) m.traverse(o => { if (o.isMesh) all.push(o) }); programs(app.renderer, all, view.scene, camera).catch(e => console.error(e)).then(() => { this.set = true; app.kadry.left = 3 })
  }
  hurry () { this.rate = 1.6 }
  stand (q, scene) { const { land } = this.app; const [x, y] = q.at; const a = q.deg * RAD; const back = q.far ? D : 0; this.room.put(scene, V(x - Math.cos(a) * back, (q.flat ? q.h : land.height(x, -y) + q.h) - MID, -(y - Math.sin(a) * back)), q.deg) }

  move (dt) {
    if (!this.set) return true; const { app } = this; dt = Math.min(dt, 0.05); this.age += dt; const was = this.t; let t = was + dt * this.rate; if (!this.new && t > HOLD) { t = Math.max(was, HOLD); this.wait += dt } this.t = t = Math.min(t, END)
    if (was < IN && t >= IN) this.build(); if (this.here && !this.new) this.swap(); if (t > FALL - 0.05) this.wide = true; if (!this.fell && t >= FALL) { this.fell = true; app.music?.(this.year, 'down') }
    while (this.cues.length && t >= this.cues[0][0]) { const { zvuk } = app; if (zvuk?.on && zvuk.once(this.cues[0][1]) === false && t < this.cues[0][0] + 3) break; this.cues.shift() }
    this.look(t); this.light(t); this.drop(t); this.write(t); if (t < END) return true; this.finish(); return false
  }

  // ---------------------------------------------------------------- взгляд
  look (t) {
    const { app, room, age } = this; const { camera } = app; const q = rail(t); const x = q[0]; const idle = smooth(IN, IN + 1.5, t) * (1 - smooth(END - 3, END, t)); const sway = [0.012 * Math.sin(age * 0.9) + 0.02 * Math.sin(age * 0.47), 0.014 * Math.sin(age * 1.3)]
    room.spot(x, q[1] + sway[0] * idle, q[2] + sway[1] * idle, camera.position); room.spot(q[3], q[4], q[5], aim); camera.near = x > -2 && x < D + 1 ? 0.03 : this.near0; app.lens(q[6]); camera.up.set(0, 1, 0); camera.lookAt(aim); camera.updateMatrixWorld(); app.rig.pos.copy(camera.position); this.inside = x > DOOR; room.outside(!this.inside, camera)
  }

  // ---------------------------------------------------------------- свет сквозь щели
  light (t) {
    // ждём новый год: камера стоит, а солнце ещё чуть-чуть опускается, всё медленнее. Доедет вместе с досками
    const { room } = this; const late = 0.6 * (1 - Math.exp(-this.wait / 9)); const at = SUTKI.at(t + late * (1 - smooth(HOLD, HOLD + 1.6, t))); const [az, el, k] = at.uShade; const s = { az, el, k, c: at.c, sky: at.sky }; const open = this.fell ? smooth(FALL, FALL + 0.65, t) : 0
    room.shine(s, open); room.u.uCard.value.w = 1 - smooth(FALL + 0.35, FALL + 1.7, t); this.k = s.k; const q = rail(t)[0]; const out = 1 - smooth(D - 2.6, D - 0.7, q); room.u.uAir.value.w *= out; room.u.uRays2.value *= (1 - 0.70 * open) * (0.45 + 0.55 * out);      // окно открылось: лучей втрое больше, каждый слабее, иначе всё сливается в жёлтое
    this.bloom = (0.30 + 0.30 * s.k) * smooth(-14, -4, q) * (1 - 0.6 * open) * (1 - smooth(D - 1, D + 2, q))
  }

  // ---------------------------------------------------------------- доски. Одна за двенадцать лет повисла сама, две падают на глазах: срываются с одного гвоздя, качнутся на другом и летят вниз
  drop (t) {
    const { boards } = this.room; const sag = smooth(15.6, 17.0, t); const b0 = boards[0]; const N = 0.44; hang(b0, BOARDS[0][0], BOARDS[0][1] - 0.13 * sag, -N)
    for (const [i, at, side] of [[2, FALL, 1], [1, FALL + 0.42, -1]]) { const b = boards[i]; const s = t - at; if (s <= 0) continue; const swing = Math.min(s, 0.62); const a = BOARDS[i][1] - side * 1.35 * (swing / 0.62) ** 2; hang(b, BOARDS[i][0], a, side * N); const f = s - 0.62; if (f > 0) { b.z -= 0.5 * f + 4.9 * f * f; b.a -= side * f * 2.2; b.out = 0.10 * f } }
    this.room.nail()
  }

  // ---------------------------------------------------------------- новый год
  build () {
    const { app } = this; app.load(this.year).then(() => app.turn(this.year, () => true, true)).then(() => {
      if (app.teams) app.teams.hush = true; app.kino.ready(); const { camera } = app; const p = camera.position.clone(); const q = camera.quaternion.clone(); const fov = app.angle; const { room } = this; const keep = [room.o.clone(), room.f.clone(), room.l.clone()]
      // год вешаем туда, где камера будет, когда он проступит
      place(room, FIELD, app.land); const k = rail(27.5); room.spot(k[0], k[1], k[2], camera.position); room.spot(k[3], k[4], k[5] + 2.1, aim); app.lens(k[6]); camera.lookAt(aim); this.sign = new Sign(app, this.year, this.face.line || 'Деревня N', this.face.cream); this.sign.u.uLit.value = 0; room.o.copy(keep[0]); room.f.copy(keep[1]); room.l.copy(keep[2]); camera.position.copy(p); camera.quaternion.copy(q); app.lens(fov); camera.updateMatrixWorld()
      return programs(app.renderer, [this.sign.mesh], app.scene, camera)
    }).then(() => { this.here = true }).catch(e => { console.error(e); location.search = '?god=' + this.year })
  }
  /** комната переезжает к полю. В ней ничего не меняется, а за вторым окном теперь 1898 год */
  swap () {
    const { app, room } = this; this.new = true; app.nebo.renew(); U.uDawn.value.copy(U.uSun.value); app.view.heaven(); for (const n of ['uSail', 'uDrift']) { const a = this.old.garb[n]; if (a?.copy) U[n].value.copy(a); else U[n].value = a }
    this.stand(FIELD, app.scene); this.clear(); this.look(this.t); for (const q of this.shut) q.gone(); this.old.view.gone(); this.old = null; app.tidy?.()
  }
  /** прохожих у самой камеры на выходе из окна нет */
  clear () { const { app, room } = this; app.kino.clear({ p: u => { const k = rail(FALL + (END - FALL) * u); return room.spot(k[0], k[1], k[2]) } }) }

  size (w, h) { if (this.old && this.old.view !== this.app.view) this.old.view.size(w, h) }
  draw () {
    const { app, old } = this; const { camera } = app; const { uKino, uCut } = KINO; const was = [uKino.value.x, uCut.value]; if (this.bloom > was[0]) { uKino.value.x = this.bloom; uCut.value = 0.62 }
    // в комнате улицы не видно, её и не рисуем
    if (this.inside && !this.wide) camera.layers.set(OWN); if (this.new) app.view.draw(); else dressed(old.garb, () => old.view.draw()); camera.layers.enableAll(); uKino.value.x = was[0]; uCut.value = was[1]
  }

  write (t) { if (!this.sign || this.signed) return; const { u } = this.sign; u.uLit.value = smooth(24.6, 26.8, t); const go = smooth(END - 2.6, END - 0.2, t); u.uGo.value = Math.max(0.3 * (1 - smooth(24.6, 27.4, t)), go); if (go >= 1) { this.signed = true; this.sign.gone() } }
  finish () {
    const { app } = this; this.room.gone(); if (!this.signed) this.sign?.gone(); app.both = null; app.camera.near = this.near0; if (app.teams) app.teams.hush = false; app.lens(WAY.at(-1)[3]); app.rig.put(app.camera.position.clone(), aim.clone()); document.body.classList.remove('up', 'leap')
  }
}
const aim = V(0, 0, 0)
const place = (room, q, land) => { const a = q.deg * RAD; const [x, y] = q.at; room.f.set(Math.cos(a), 0, -Math.sin(a)); room.l.set(-Math.sin(a), 0, -Math.cos(a)); room.o.set(x - Math.cos(a) * D, land.height(x, -y) + q.h - MID, -(y - Math.sin(a) * D)) }
/** доска висит на гвозде side (влево от середины), наклон a */
const hang = (b, z, a, side) => { b.a = a; b.y = side - side * Math.cos(a); b.z = z - side * Math.sin(a); b.out = 0 }
/** закат над избой: солнце село за церковным холмом, прямо за ней */
function evening (view) {
  const dome = (low, lowM, mid, midM, top, glow, shade, light, lightM) => [low, lowM, mid, midM, top, glow, shade, light, lightM, light, lightM, shade, light, lightM]
  for (const [n, c] of Object.entries({ uSunC: [0.10, 0.07, 0.07], uSkyC: [0.085, 0.110, 0.230], uLowC: [0.045, 0.048, 0.080], uHazeA: [0.095, 0.110, 0.220], uHazeB: [0.62, 0.27, 0.14], uHaze: [40, 380, 0.90] })) U[n].value.set(...c)
  U.uShade.value = 1; U.uLamp.value = 0; U.uEve.value = 0; U.uDawn.value.set(-0.994, 0.03, 0.10).normalize(); const sky = dome([0.17, 0.13, 0.22], [1.15, 0.44, 0.15], [0.085, 0.100, 0.230], [0.42, 0.20, 0.20], [0.026, 0.045, 0.140], [0.70, 0.28, 0.08], [0.060, 0.066, 0.150], [0.20, 0.13, 0.20], [0.95, 0.36, 0.16]); for (const u of [U.uSkyD, U.uSkyE]) u.value.forEach((v, i) => v.set(...sky[i])); view.heaven()
}
/** где камера в эту секунду: [вперёд, влево, вверх, куда ×3, угол], без рывков между точками */
function rail (t) {
  let i = 0; while (i < WAY.length - 2 && t > WAY[i + 1][0]) i++; const row = k => { const [s, p, q, f] = WAY[Math.min(Math.max(k, 0), WAY.length - 1)]; return [s, ...p, ...q, f] }; const [A, B, C, E] = [row(i - 1), row(i), row(i + 1), row(i + 2)]; const h = C[0] - B[0]; const u = Math.min(1, Math.max(0, (t - B[0]) / h)); const u2 = u * u; const u3 = u2 * u
  return [1, 2, 3, 4, 5, 6, 7].map(n => { const s0 = i ? (C[n] - A[n]) / (C[0] - A[0]) * h : (C[n] - B[n]) * 0.9; const s1 = i < WAY.length - 2 ? (E[n] - B[n]) / (E[0] - B[0]) * h : (C[n] - B[n]) * 0.6; return B[n] * (2 * u3 - 3 * u2 + 1) + s0 * (u3 - 2 * u2 + u) + C[n] * (3 * u2 - 2 * u3) + s1 * (u3 - u2) })
}

// Поезд перед камерой: из чего он сделан и как рисуется.
// Состав это лист с рисунками: паровоз, тендер, вагоны, всё видно сбоку и написано мазками при загрузке. Рядом с цветом записано, насколько вещь толста в этом месте (alpha), поэтому поезд не плоский:
// луч из глаза идёт сквозь него по шагам, и в просвете видны торцы вагонов. На скорости всё смазано, как на плёнке: ровно на столько, сколько поезд проходит от кадра до кадра (uShut), короче видны скачки. Насыпь, рельсы, пар и дым рисует та же программа, прямо поверх снятой деревни.
// Метры: s назад от буфера паровоза, y вверх от рельсов, поперёк пути толщина до 1.5 в каждую сторону.
import { Pass, T, V, clamp, rng, smooth, target } from './core.js'

// ---------------------------------------------------------------- состав
const CELL = [8.6, 5.2]; const LOW = 0.3; const PX = 104; const COLS = 2; const ROWS = 4      // клетка листа в метрах, сколько в ней под рельсами, точек на метр
const [LOCO, TENDER, SHUT, OPEN, FLAT, MEN, LAST] = [0, 1, 2, 3, 4, 5, 6]
export const HEADLEN = 14.3; export const STEP = 8.1                        // паровоз с тендером и шаг вагонов
export const CARS = [SHUT, OPEN, FLAT, SHUT, SHUT, SHUT, MEN, OPEN, FLAT, LAST]      // год меняется за четвёртым, пятым и шестым: они глухие и закрывают весь кадр
export const LONG = HEADLEN + STEP * CARS.length
/** где середина глухих вагонов, метры от буфера паровоза */
export const BLIND = HEADLEN + STEP * 4.5

/** краска: рисунок и толщина на двух холстах сразу, края неровные, поверх мазки */
class Sheet {
  constructor () {
    this.w = Math.round(CELL[0] * PX) * COLS; this.h = Math.round(CELL[1] * PX) * ROWS; const make = () => { const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; return c.getContext('2d', { willReadFrequently: true }) }
    this.c = make(); this.d = make(); this.d.fillStyle = '#000'; this.d.fillRect(0, 0, this.w, this.h); this.r = rng(73)
  }
  cell (k, draw) { const ox = (k % COLS) * this.w / COLS; const oy = Math.floor(k / COLS) * this.h / ROWS; for (const x of [this.c, this.d]) { x.save(); x.beginPath(); x.rect(ox + 1, oy + 1, this.w / COLS - 2, this.h / ROWS - 2); x.clip(); x.translate(ox, oy + (CELL[1] - LOW) * PX); x.scale(PX, -PX) } draw(this); this.c.restore(); this.d.restore() }
  tone (hex, by) { const v = parseInt(hex.slice(1), 16); return `rgb(${[v >> 16, v >> 8 & 255, v & 255].map(q => Math.round(clamp(q * (1 + by), 0, 255))).join()})` }
  /** многоугольник: точки, цвет, толщина в метрах; мазки вдоль along, len на wid */
  poly (pts, hex, deep, { along = 0, len = 0.9, wid = 0.09, dabs = 1, wild = 0.22, rough = 0.018 } = {}) {
    const { c, d, r } = this; const edge = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.35)); for (let k = 0; k < n; k++) edge.push([p[0] + (q[0] - p[0]) * k / n + (r() - 0.5) * rough * 2, p[1] + (q[1] - p[1]) * k / n + (r() - 0.5) * rough * 2]) })
    const path = x => { x.beginPath(); edge.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath() }; const g = Math.round(Math.max(deep, 0.34) / 1.5 * 255); path(d); d.fillStyle = `rgb(${g},${g},${g})`; d.fill(); path(c); c.fillStyle = hex; c.fill()
    const X = pts.map(p => p[0]); const Y = pts.map(p => p[1]); const [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; c.save(); path(c); c.clip(); c.lineCap = 'round'
    for (let i = 0, n = Math.min(900, (x1 - x0) * (y1 - y0) / (len * wid) * 2.2 * dabs); i < n; i++) { const x = x0 + r() * (x1 - x0); const y = y0 + r() * (y1 - y0); const a = along + (r() - 0.5) * 0.14; const l = len * (0.4 + 0.8 * r()) / 2; c.strokeStyle = this.tone(hex, (r() - 0.5) * 2 * wild); c.lineWidth = wid * (0.5 + 0.8 * r()); c.beginPath(); c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke() } c.restore()
  }
  box (x, y, w, h, hex, deep, o) { this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], hex, deep, o) }
  ring (x, y, R, hex, deep, o = {}) { const n = 26; this.poly(Array.from({ length: n }, (_, i) => [x + R * Math.cos(i / n * 6.2832), y + R * Math.sin(i / n * 6.2832)]), hex, deep, { len: 0.3, wid: 0.05, rough: 0.006, ...o }) }
  line (x0, y0, x1, y1, w, hex, deep) { const l = Math.hypot(x1 - x0, y1 - y0); const nx = -(y1 - y0) / l * w / 2; const ny = (x1 - x0) / l * w / 2; this.poly([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], hex, deep, { along: Math.atan2(y1 - y0, x1 - x0), len: 0.5, wid: w * 0.4, rough: 0.008 }) }
  /** прорезать насквозь */
  hole (x, y, w, h) { for (const q of [this.c, this.d]) { q.fillStyle = '#000'; q.fillRect(x, y, w, h) } }
  /** круглое, как котёл: толщина сходит к краям */
  barrel (x0, x1, y, R, hex) { const n = 24; this.box(x0, y - R, x1 - x0, 2 * R, hex, R, { len: 1.6, wid: 0.07, rough: 0.006 }); for (let i = 0; i < n; i++) { const a = -R + 2 * R * i / n; const b = a + 2 * R / n; const m = (a + b) / 2; const g = Math.round(Math.sqrt(R * R - m * m) / 1.5 * 255); this.d.fillStyle = `rgb(${g},${g},${g})`; this.d.fillRect(x0, y + a, x1 - x0, b - a + 0.01) } }
  wheel (x, R, hex, spokes, deep = 0.86) { this.ring(x, R, R, hex, deep); const gap = R * 0.17; const many = spokes; for (let i = 0; i < many; i++) { const a0 = (i + 0.2) / many * 6.2832; const a1 = (i + 0.8) / many * 6.2832; const inner = R * 0.24; const outer = R - gap; for (const q of [this.c, this.d]) { q.fillStyle = '#000'; q.beginPath(); q.arc(x, R, outer, a0, a1); q.arc(x, R, inner, a1 - 0.12, a0 + 0.12, true); q.closePath(); q.fill() } } }
  done () { const a = this.c.getImageData(0, 0, this.w, this.h); const b = this.d.getImageData(0, 0, this.w, this.h).data; for (let i = 0; i < a.data.length; i += 4) a.data[i + 3] = b[i]; const t = new T.DataTexture(new Uint8Array(a.data.buffer), this.w, this.h, T.RGBAFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; return t }
}

const IRON = '#2b2b30'; const SOOT = '#1c1c21'; const RED = '#664438'; const PLANK = '#5b5148'; const FRAME = '#33291f'
function under (q, long, from = 0.45) { for (const x of [from + 1.25, from + long - 1.25]) { q.wheel(x, 0.5, IRON, 8); q.box(x - 0.42, 0.72, 0.84, 0.16, FRAME, 1.0); q.box(x - 0.13, 0.42, 0.26, 0.36, IRON, 1.0) } q.box(from, 0.92, long, 0.27, FRAME, 1.3, { len: 1.4 }); q.line(from + 1.7, 0.62, from + long - 1.7, 0.62, 0.05, IRON, 0.7); for (const x of [from - 0.42, from + long]) { q.box(x, 0.98, 0.42, 0.12, IRON, 0.95) } }
function wagon (q, long, open) {
  const x = 0.45; under(q, long); q.box(x, 1.16, long, 2.2, RED, 1.37, { len: 1.3, wid: 0.13, wild: 0.26 }); for (let y = 1.38; y < 3.3; y += 0.22) q.c.fillStyle = 'rgba(20,10,8,.42)', q.c.fillRect(x, y, long, 0.022)
  for (const a of [0, 0.29, 0.5, 0.71, 1]) if (!open || Math.abs(a - 0.5) > 0.1) q.box(x + a * (long - 0.12), 1.16, 0.12, 2.2, '#4e3229', 1.4); q.line(x + 0.1, 1.25, x + long * 0.29, 3.3, 0.1, '#4e3229', 1.4); q.line(x + long - 0.1, 1.25, x + long * 0.71, 3.3, 0.1, '#4e3229', 1.4)
  if (open) { q.hole(x + long / 2 - 1.32, 1.24, 2.64, 1.98); q.box(x + long / 2 - 1.4, 3.2, 2.8, 0.1, FRAME, 1.42); q.box(x + long / 2 + 1.34, 1.2, 1.15, 2.05, '#5c4035', 1.45, { along: 1.57 }) } else { q.box(x + long / 2 - 0.95, 1.2, 1.9, 2.05, '#5a3d33', 1.45, { along: 1.57, len: 1.2 }); q.line(x + long / 2 - 0.9, 1.3, x + long / 2 + 0.9, 3.15, 0.09, '#46302a', 1.47) }
  // крыша: дугой, с мокрым светом по самому верху
  const top = []; for (let i = 0; i <= 12; i++) { const a = i / 12; top.push([x - 0.1 + a * (long + 0.2), 3.36 + 0.02 * Math.sin(a * 9)]) } q.poly([...top, [x + long + 0.1, 3.52], [x - 0.1, 3.52]], '#3c3a3c', 1.42, { len: 1.6 }); q.box(x, 3.5, long, 0.13, '#4a474a', 0.9, { len: 1.6 }); q.box(x + 0.1, 3.61, long - 0.2, 0.07, '#565357', 0.45, { len: 1.6 })
}
function flat (q, long, load) { const x = 0.45; under(q, long); q.box(x, 1.16, long, 0.12, PLANK, 1.36, { len: 1.4 }); for (const a of [0.02, 0.26, 0.5, 0.74, 0.98]) q.box(x + a * (long - 0.1), 1.2, 0.09, load === 'men' ? 0.16 : 0.42, FRAME, 1.36)
  if (load === 'wood') { const r = q.r; for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) q.box(x + 0.35 + r() * 0.5, 1.28 + j * 0.17, long - 1 - r() * 0.7, 0.18, ['#6e5a42', '#7b6749', '#5d4b38'][(i + j) % 3], 1.0 - 0.2 * j, { len: 1.8, wid: 0.05 }) }
  if (load === 'men') for (const [a, big, hat, lean] of [[1.2, 1, 1, 0.05], [2.05, 0.92, 0, -0.06], [4.7, 1, 1, -0.08], [5.45, 0.95, 1, 0.07]]) man(q, x + a, 1.28, big, hat, lean) ; if (load === 'men') { q.poly([[x + 3.1, 1.28], [x + 3.9, 1.28], [x + 3.82, 1.62], [x + 3.5, 1.78], [x + 3.2, 1.6]], '#7a6c54', 0.3); q.poly([[x + 6.0, 1.28], [x + 6.6, 1.28], [x + 6.5, 1.6], [x + 6.25, 1.7], [x + 6.05, 1.55]], '#6b5d49', 0.3) }
}
/** мужик сидит на платформе: одни очертания */
function man (q, x, y, k, hat, lean) { const p = (a, b) => [x + (a + lean * b) * k, y + b * k]; const coat = ['#4b4540', '#5a4c3e', '#46423f'][Math.floor(q.r() * 3)]; q.poly([p(-0.24, 0), p(0.5, 0), p(0.52, 0.16), p(0.2, 0.3), p(0.17, 0.62), p(0.07, 0.84), p(-0.14, 0.84), p(-0.24, 0.66), p(-0.28, 0.4)], coat, 0.26, { along: 1.2, len: 0.3, wid: 0.06 }); q.poly([p(0.36, 0.05), p(0.56, 0.05), p(0.5, 0.42), p(0.34, 0.4)], '#3a3633', 0.2, { along: 1.5, len: 0.25 }); q.ring(...p(-0.03, 0.92), 0.13 * k, '#5d4636', 0.12); q.poly([p(0.0, 0.76), p(0.13, 0.8), p(0.1, 0.94), p(-0.04, 0.9)], '#3a2c23', 0.1); if (hat) q.poly([p(-0.21, 0.95), p(0.17, 0.95), p(0.11, 1.15), p(-0.14, 1.14)], '#2f2b29', 0.14); else q.poly([p(-0.18, 0.88), p(0.09, 0.98), p(0.06, 1.08), p(-0.13, 1.06)], '#4a3527', 0.12) }

export function paintTrain () {
  const q = new Sheet()
  q.cell(LOCO, q => { // передом влево: буфер у нуля
    for (const [x, R] of [[2.55, 0.5]]) q.wheel(x, R, IRON, 8); for (const x of [4.0, 5.55, 7.0]) q.wheel(x, 0.66, '#5a2f28', 12); q.line(3.0, 0.62, 7.05, 0.70, 0.1, '#8b8890', 0.98); q.box(0.45, 0.94, 7.9, 0.2, IRON, 1.2, { len: 1.6 }); q.box(1.35, 0.55, 1.35, 0.5, '#36363c', 1.25); q.box(0, 0.95, 0.5, 0.16, IRON, 0.95); q.box(0.4, 0.72, 0.22, 0.52, '#5c2b22', 1.35)
    q.barrel(1.2, 6.0, 2.12, 0.72, '#33353c'); const shine = (y, h, hex) => { const { c, r } = q; c.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = 1.3 + r() * 4.2; c.strokeStyle = q.tone(hex, (r() - 0.5) * 0.4); c.lineWidth = 0.03 + 0.04 * r(); const v = y + (r() - 0.5) * h; c.beginPath(); c.moveTo(x, v); c.lineTo(x + 0.25 + 0.5 * r(), v); c.stroke() } }
    shine(2.52, 0.22, '#8d8390'); shine(2.32, 0.2, '#5d5a66'); shine(1.62, 0.2, '#22222a'); for (const x of [2.1, 3.3, 4.6]) { q.c.fillStyle = '#8a7040'; q.c.fillRect(x, 1.42, 0.06, 1.4) } q.box(1.12, 1.4, 0.16, 1.45, SOOT, 0.72)
    // труба раструбом, сухопарник, свисток, будка
    q.poly([[1.52, 2.7], [2.02, 2.7], [2.0, 3.35], [2.34, 3.95], [2.2, 4.12], [1.34, 4.12], [1.2, 3.95], [1.54, 3.35]], SOOT, 0.36, { along: 1.57 }); q.poly([[3.55, 2.75], [4.35, 2.75], [4.33, 3.3], [4.12, 3.55], [3.78, 3.55], [3.57, 3.3]], '#6b5530', 0.4, { along: 1.57, len: 0.4 }); q.box(5.35, 2.8, 0.12, 0.45, '#7a6236', 0.07)
    q.box(6.0, 1.14, 0.32, 2.35, '#2c3530', 1.3, { along: 1.57 }); q.box(6.3, 1.14, 1.9, 1.05, '#2c3530', 1.3); q.box(5.85, 3.42, 2.75, 0.16, '#25282a', 1.42, { len: 1.5 }); q.line(8.05, 2.1, 8.05, 3.45, 0.07, IRON, 1.28); q.poly([[7.0, 2.1], [7.44, 2.1], [7.42, 2.75], [7.3, 2.98], [7.12, 2.96], [7.0, 2.7]], '#23201e', 0.3); q.ring(7.22, 3.1, 0.12, '#5b4335', 0.12); q.box(0.36, 1.18, 0.2, 0.3, '#6d5a35', 1.05)
  })
  q.cell(TENDER, q => { for (const x of [1.35, 2.85, 4.35]) q.wheel(x, 0.5, IRON, 8); q.box(0.35, 0.92, 5.0, 0.24, FRAME, 1.25, { len: 1.4 }); q.box(0.45, 1.16, 4.8, 1.25, '#2c3530', 1.3, { len: 1.2 }); q.box(0.4, 2.36, 4.9, 0.09, IRON, 1.34); q.box(-0.1, 1.0, 0.6, 0.14, IRON, 0.9); q.box(5.3, 0.98, 0.5, 0.12, IRON, 0.95)
    q.poly([[0.9, 2.42], [1.5, 2.72], [2.3, 2.88], [3.4, 2.92], [4.4, 2.76], [5.0, 2.44]], '#4d3b2b', 0.95, { along: 0.1, len: 0.6, wid: 0.13, wild: 0.4, rough: 0.05 }) })
  q.cell(SHUT, q => wagon(q, 7.2, false)); q.cell(OPEN, q => wagon(q, 7.2, true)); q.cell(FLAT, q => flat(q, 7.2, 'wood')); q.cell(MEN, q => flat(q, 7.2, 'men'))
  q.cell(LAST, q => { wagon(q, 6.1, false); q.box(6.55, 0.92, 1.05, 0.27, FRAME, 1.3); q.box(6.55, 3.42, 1.1, 0.1, '#3c3a3c', 1.4); q.box(7.5, 1.16, 0.08, 2.3, IRON, 1.3); q.box(6.6, 1.95, 0.95, 0.08, IRON, 1.3) })
  // травы у насыпи: тонкие, по краям кадра выше. Клетка та же, но в ней не восемь метров, а меньше четырёх, поэтому рисунок мельче
  q.cell(7, q => { const k = CELL[0] / WEED[0]; const { r } = q; const hue = ['#4c5a38', '#5a6440', '#3f4c33', '#6f6c46', '#7d7650']
    for (let i = 0; i < 190; i++) {
      const x = r() * CELL[0]; const edge = clamp(Math.abs(x / CELL[0] - 0.47) * 2.1); const h = (0.42 + 0.34 * r() + 0.62 * edge ** 2.2 * r()) * k; const lean = (r() - 0.42) * 0.55; const c = hue[Math.floor(r() * 5)]; const w = 0.020 + 0.022 * r(); const n = 8; let [a, b] = [x, -LOW]; let to = 0
      for (let j = 1; j <= n; j++) { const f = j / n; const u = x + lean * h * f * f; const v = -LOW + h * (f - 0.10 * Math.abs(lean) * f * f); to = Math.atan2(v - b, u - a); q.line(a, b, u, v, w * (1.15 - 0.75 * f), c, 1.4); [a, b] = [u, v] }
      if (r() > 0.55) for (let j = 0; j < 7; j++) { const u = a - Math.cos(to) * j * 0.045 + (r() - 0.5) * 0.05; q.ring(u, b - Math.sin(to) * j * 0.045, 0.024 + 0.012 * r(), ['#8d8258', '#7a7450'][j % 2], 1.4) }
    }
  })
  return q.done()
}

// ---------------------------------------------------------------- программа
const STEPS = 7; const BLUR = 6; const WEED = [3.6, 2.18]      // шагов вглубь, мгновений на кадр; бурьян у самых глаз, метры
const TRAIN = /* glsl */`uniform sampler2D uA, uAd, uTrain; uniform mat4 uInv; uniform vec3 uO, uAlong, uOver, uLit, uRim, uBed, uSmoke, uSteam; uniform vec3 uWeedC; uniform vec2 uWeed; uniform float uFront, uPace, uShut, uDust, uWind; uniform vec4 uGlow;
const int TILE[${CARS.length}] = int[${CARS.length}](${CARS.join()});
const float LONG = ${LONG.toFixed(2)};
// что стоит в этом месте состава: цвет и полтолщины
vec4 car(float s, float y) { if (s < 0. || s > LONG || y < -.05 || y > 4.85) return vec4(0.); float x; int k; if (s < 8.6) { k = ${LOCO}; x = s; } else if (s < ${HEADLEN.toFixed(1)}) { k = ${TENDER}; x = s - 8.5; } else { float a = (s - ${HEADLEN.toFixed(1)}) / ${STEP.toFixed(1)}; int i = min(int(a), ${CARS.length - 1}); k = TILE[i]; x = (a - float(i)) * ${STEP.toFixed(1)}; }
  vec2 u = vec2(x / ${CELL[0].toFixed(1)}, (${(CELL[1] - LOW).toFixed(1)} - y) / ${CELL[1].toFixed(1)}); vec4 c = textureLod(uTrain, (vec2(float(k % ${COLS}), float(k / ${COLS})) + clamp(u, .003, .997)) / vec2(${COLS}., ${ROWS}.), 0.); c.a *= 1.5; return c; }
float open(float s) { return 1. - smoothstep(.2, 1., car(s, 2.4).a) * .8 - smoothstep(.2, 1., car(s, 1.7).a) * .2; }
void main() {
  vec3 bg = textureLod(uA, vUv, 0.).rgb; float zb = textureLod(uAd, vUv, 0.).r; vec4 h = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 w = normalize(h.xyz / h.w - uEye), e = uEye - uO; vec3 E = vec3(dot(e, uAlong), e.y, dot(e, uOver)), d = vec3(dot(w, uAlong), w.y, dot(w, uOver)); vec3 c = bg; float near = 0.;
  float nz = fract(52.9829189 * fract(dot(gl_FragCoord.xy + floor(fract(uTime * 3.7) * 32.) * 5.588, vec2(.06711056, .00583715)))), nz2 = h21(gl_FragCoord.yx + 17.3 + fract(uTime) * 37.);
  // ---- насыпь: щебень, шпалы, рельсы
  if (d.y < -.001) { float t = (-.22 - E.y) / d.y; vec3 P = E + d * t; float z = P.z, rag = (vn(P.xz * 1.6) - .5) * .5 + (vn(P.xz * 6.) - .5) * .22;
    if (z < 2.35 + rag) { vec2 q = P.xz; float s = uFront - q.x; vec3 dab = daub(q * vec2(9., 13.), 20.); float stone = sat(dab.r * .55 + vn(q * vec2(11., 14.)) * .30 + vn(q * vec2(2.1, 3.)) * .30); vec3 b = uBed * mix(.62, 1.32, stone); vec3 grass = uBed * vec3(.62, .86, .42) * mix(.55, 1.35, vn(q * vec2(9., 3.))); b = mix(b, grass, smoothstep(1.50, 1.95, abs(z) + rag * 1.5 + (dab.g - .5) * .6));
      float tie = abs(fract(q.x / .82) - .5) * .82; if (abs(z) < 1.32 + (h21(vec2(floor(q.x / .82), 3.)) - .5) * .14) b = mix(uBed * vec3(.58, .47, .42) * mix(.7, 1.25, vn(q * vec2(24., 2.5))), b, smoothstep(.11, .15, tie));
      // под поездом темно, а в просветах по щебню бегут полосы света
      float over = smoothstep(-.5, .9, s) * smoothstep(LONG + .5, LONG - 1.2, s), lit = open(s + (z + 1.4) * .25) * .5 + open(s + .7) * .25 + open(s - .7) * .25; b *= mix(1., mix(.34, 1., lit) * mix(.55, 1., smoothstep(1.1, 2.3, abs(z))), over);
      vec2 g = vec2(s - uGlow.x, z); b += vec3(1., .36, .08) * uGlow.y * exp(-dot(g * g, vec2(.5, .35))) * mix(.6, 1.2, stone) + vec3(1., .62, .26) * uGlow.z * .34 * exp(-max(-s, 0.) * .32) * smoothstep(.6, -.6, s) * exp(-z * z * .35) * mix(.5, 1.3, stone); c = b; near = 1.;
      for (int i = 0; i < 2; i++) { float r = i == 0 ? .762 : -.762; float a = (r - .04 - E.z) / d.z, y = E.y + d.y * a, x = E.x + d.x * a; if (y < 0. && y > -.16) c = mix(uBed * vec3(.50, .36, .30), uBed * vec3(.26, .20, .20), smoothstep(-.02, -.10, y)) * mix(1., mix(.3, .8, lit), over); float tt = -E.y / d.y, zz = abs(E.z + d.z * tt - r), aa = fwidth(E.z + d.z * tt) * .7; c = mix(c, mix(uRim * (.72 + .36 * vn(vec2(P.x * 1.3, 2.))), uRim * .30, over * (1. - lit * .6)), 1. - smoothstep(.045 - aa * .3, .045 + aa, zz)); } } }
  // ---- состав: по несколько мгновений на кадр, в каждом луч идёт от ближней стены к дальней
  vec4 sum = vec4(0.); if (uFront > -14. && uFront < LONG + 14.) for (int i = 0; i < ${BLUR}; i++) { float move = ((float(i) + nz) / ${BLUR}. - .5) * uShut * uPace;
    for (int k = 0; k <= ${STEPS}; k++) { float z = -1.46 + 2.92 * (float(k) + (k > 0 && k < ${STEPS} ? nz2 - .5 : 0.)) / ${STEPS}.; float t = (z - E.z) / d.z, y = E.y + d.y * t; if (y < 0. || y > 4.4) continue; float s = uFront - (E.x + d.x * t) + move; vec4 q = car(s, y); if (q.a < abs(z) - .06 || q.a < .04) continue; if (y < 1.05 && q.a - abs(z) > .5) continue;
      float side = k == 0 ? 1. : q.a - abs(z) < .30 ? .92 : .46;      // торец и нутро темнее стены
      vec3 m = pow(q.rgb, vec3(1.3)) * uLit * side; float up = car(s, y + .07).a; m += uRim * .34 * smoothstep(.35, .0, up / max(q.a, .1)) * step(1.2, y); m += vec3(1., .30, .06) * uGlow.y * .5 * exp(-dot(vec2(s - uGlow.x, (y - .7) * 1.6), vec2(s - uGlow.x, (y - .7) * 1.6)) * .55); sum += vec4(m, 1.); break; } }
  sum /= ${BLUR}.; c = mix(c, sum.rgb / max(sum.a, .001), sum.a); near = max(near, sum.a);
  // ---- пар у колёс и дым над составом: облако остаётся там, где его выпустили, растёт и тает
  { float t = -E.z / d.z; vec3 P = E + d * t; float back = uFront - P.x, age = (back - 1.7) / uPace; if (age > 0.) { float r = .42 + .62 * age, y = 4.3 + .5 * (1. - exp(-age)) - .10 * age; vec2 q = vec2(P.x + age * .7, P.y - age * .25); float n = fbm(q * mix(1.1, .34, sat(age / 4.)) + 3.) , a = smoothstep(1.05, .15, abs(P.y - y) / r + (n - .5) * 2.1) * exp(-age * uDust) * .92 * smoothstep(0., .16, age); c = mix(c, uSmoke * mix(.62, 1.35, sat(n * 1.5 - .25 + (P.y - y) / r * .35)), a); near = max(near, step(.5, a)); }
    t = (-1.55 - E.z) / d.z; P = E + d * t; back = uFront - P.x; age = (back - .9) / uPace; if (age > 0. && t > 0.) { float r = .30 + 1.5 * age, y = .45 + .5 * age; float n = fbm(vec2(P.x + age, P.y - age * .8) * 1.5), a = smoothstep(1.05, .1, abs(P.y - y) / r + (n - .5) * 2.3) * exp(-age * 2.2) * .85 * smoothstep(0., .13, age); c = mix(c, uSteam * mix(.72, 1.2, n), a); } }
  // ---- два фонаря спереди и красный сзади
  for (int i = 0; i < 3; i++) { vec3 L = vec3(uFront + (i < 2 ? -.3 : -LONG + .5), i < 2 ? 1.33 : 1.9, i == 0 ? -.8 : i == 1 ? .8 : -.9) - E; float a = dot(L, d); if (a < 0.) continue; float r = length(L - d * a), see = i < 2 ? smoothstep(-.12, .30, dot(normalize(L), vec3(-1., 0., 0.))) : 1.; vec3 q = i < 2 ? vec3(1., .66, .26) : vec3(1., .13, .06); c += q * uGlow.z * see * (exp(-r * r * 160.) * 1.6 + .050 / (r * r * 9. + .10) * exp(-r * 1.2)); }
  // ---- бурьян у самых глаз: одни очертания, поезд треплет его ветром
  { float t = (uWeed.x - E.z) / d.z, y = E.y + d.y * t - uWeed.y, x = E.x + d.x * t; if (t > 0. && y > 0. && y < ${WEED[1].toFixed(2)}) { float g = y * y; x += g * (.035 * sin(uTime * 1.3 + x * 2.) + uWind * (.16 + .07 * sin(uTime * 19. + x * 5.) + .04 * sin(uTime * 31. + x * 11.))); vec2 u = vec2(fract(x / ${WEED[0].toFixed(1)} + .5), 1. - y / ${WEED[1].toFixed(2)}); vec4 q = textureLod(uTrain, (vec2(1., 3.) + clamp(u, .003, .997)) / vec2(${COLS}., ${ROWS}.), 0.); float a = smoothstep(.25, .6, q.a); c = mix(c, pow(q.rgb, vec3(1.2)) * uWeedC, a); near = max(near, a); } }
  o = vec4(c, 1.); gl_FragDepth = near > .4 ? min(zb, .955) : zb; }`

/** рисует поезд, насыпь и дым поверх снятого кадра. place: точка на рельсах напротив глаз, along: куда едет, over: поперёк пути от нас */
export class Train {
  constructor () { this.tex = paintTrain(); const n = v => ({ value: v }); this.pass = new Pass(TRAIN, { uA: n(null), uAd: n(null), uTrain: n(this.tex), uInv: n(new T.Matrix4()), uO: n(V(0, 0, 0)), uAlong: n(V(1, 0, 0)), uOver: n(V(0, 0, 1)), uLit: n(V(1, 1, 1)), uRim: n(V(1, 1, 1)), uBed: n(V(0.3, 0.3, 0.3)), uSmoke: n(V(0.5, 0.5, 0.5)), uSteam: n(V(0.9, 0.9, 0.9)), uFront: n(-100), uPace: n(15), uShut: n(1 / 68), uDust: n(0.3), uWind: n(0), uWeed: n(new T.Vector2(-5, 0)), uWeedC: n(V(0.4, 0.4, 0.4)), uGlow: n(new T.Vector4(6.6, 1, 1, 0)) }); Object.assign(this.pass.m, { depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth }); this.u = this.pass.u; this.rt = null }
  get mesh () { return this.pass.s.children[0] }
  size (w, h) { this.free(); this.rt = target(w, h, 0) }
  free () { this.rt?.depthTexture.dispose(); this.rt?.dispose(); this.rt = null }
  gone () { this.free(); this.pass.m.dispose(); this.tex.dispose() }
  run (renderer, camera, src) { const { u } = this; u.uA.value = src.texture; u.uAd.value = src.depthTexture; u.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); this.pass.run(renderer, this.rt); return this.rt }
}

/** Насыпь без поезда: лежит под камерой, пока та стоит у рельсов и поднимается над ними в начале фильма года. Перелетели или ушли в другое место: насыпи нет, в самой деревне её не бывает */
export class Nasyp {
  constructor (app, train) { this.app = app; this.train = train; train.u.uFront.value = -400; train.u.uGlow.value.set(0, 0, 0, 0); const { domElement: c } = app.renderer; train.size(c.width, c.height) }
  size (w, h) { this.train.size(w, h) }
  draw () {
    const { app, train } = this; const { camera, renderer } = app; const d = V(0, 0, 0).copy(camera.position).sub(train.u.uO.value); if (d.length() < 60 && d.dot(train.u.uOver.value) < 2.4) return app.view.oil(train.run(renderer, camera, app.view.shoot()))
    app.both = null; train.gone(); app.view.draw()
  }
}

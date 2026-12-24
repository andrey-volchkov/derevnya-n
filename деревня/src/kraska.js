// Надписи краской: слово, которое закрашивается слева направо, и год, написанный прямо в небе. Вид выбрал Андрей 23 декабря 2026, размеры и цвета в ВИЗУАЛ.md, раздел «Оформление».
import { T, V, mat, smooth, still } from './core.js'

const FONT = size => `700 ${size}px "Cormorant Infant"`
const PAINTS = { '--ohra': [1, '#e9b04a', '#dfa03a', '#f0c063', '#d8953a'], '--sin': [2.2, '#343d5b', '#3a4465', '#424e70', '#37405f'] }      // во сколько раз мазок крупнее и четыре краски: синим пишем только большой год

/** шрифт нужен до первой надписи: холст сам его не ждёт */
export const font = () => Promise.all(['1800', 'Деревня'].map(s => document.fonts.load(FONT(100), s))).catch(() => {})

// Полоса мазков с рваным правым краем. style.css задвигает её под слово, и видно её только внутри букв: --f от 0 до 1, сколько закрашено
for (const [name, [big, ...colors]] of Object.entries(PAINTS)) {
  const c = document.createElement('canvas'); c.width = 2240; c.height = 160; const x = c.getContext('2d'); const end = c.width - 8; let s = 11; const r = () => { s = s * 16807 % 2147483647; return s / 2147483647 }
  const dab = (from, to, wide) => { const y = r() * c.height; x.strokeStyle = colors[Math.floor(r() * 4)]; x.lineWidth = wide; x.beginPath(); x.moveTo(from, y); x.lineTo(to, y + (r() - 0.5) * 4); x.stroke() }
  x.fillStyle = colors[1]; x.fillRect(0, 0, end - 52, c.height); x.lineCap = 'round'; for (let i = 0; i < 1500; i++) { const to = r() * (end - 40); dab(to - 60 - r() * 300, to, (3 + r() * 5) * big) } for (let i = 0; i < 130 / big; i++) dab(end - 240, end - 56 + r() ** 1.5 * 50, (2.5 + r() * 5) * big)
  c.toBlob(b => document.documentElement.style.setProperty(name, `url(${URL.createObjectURL(b)})`))
}
/** надпись, которую можно закрасить */
export function coat (el, text) { el.classList.add('coat'); el.dataset.t = text; if (el.textContent !== text) el.textContent = text; return el }
/** закрасить долю f, от 0 до 1; null: как решит style.css */
export const paint = (el, f) => { if (f === null) el.style.removeProperty('--f'); else el.style.setProperty('--f', f) }

// ---------------------------------------------------------------- год в небе
const W = 1700; const H = 640; const YEAR = { size: 500, y: 400 }; const LINE = { size: 156, y: 556, wide: 1010 }; const UP = 0.255; const FAR = 1000      // надпись в точках при высоте экрана 1620, wide: строка не шире самого года; насколько её верх выше середины экрана, доля высоты; далеко, метры
const SIGN_V = 'in vec3 position; in vec2 uv; out vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
// край букв рвёт та же фактура мазка, что и всю картину; на мелком экране слабее, иначе тонкие линии пропадут (z). uGo от 0 до 1: год тает, мазок за мазком сходит в цвет облака, и его сносит ветром
const SIGN_F = `uniform sampler2D uText; uniform vec3 uInk, uInk2, uSky; uniform float uGo, uLit; in vec2 vU; out vec4 o;
void main() { vec2 p = vU * vec2(${W}., ${H}.) / 520.; vec3 n = texture(uDaub, p * vec2(.55, 1.5)).rgb, m = texture(uDaub, p * vec2(1.7, 3.1) + .4).rgb; float w = sat(.5 + (texture(uDaub, p * vec2(.13, .24) + .2).r - .5) * 1.3 + (n.r - .5) * .4) * .5 + vU.x * .12, g = sat((uGo * 1.22 - w) / .6);
  vec2 u = vU + (vec2(n.r, m.g) - .5) * (2.4 + 34. * g) / vec2(${W}., ${H}.) - vec2(g * g * .03, 0.); float z = sat(fwidth(vU.x) * ${W}. * .4 - .4), a = smoothstep(mix(.30, .06, z), mix(.70, .50, z), texture(uText, u).r + (m.b - .5) * mix(.16, .05, z)) * (1. - g * g);
  if (a < .004) discard; o = vec4(mix(mix(uInk, uInk2, sat(n.g * 1.3 - .25)) * (.93 + .14 * m.r), uSky, sat(g * 1.1 + uGo * .55)), a * .96 * uLit); }`
const BOLD = 2.6; const sized = (q, text) => { if (!q.wide) return q.size; const x = document.createElement('canvas').getContext('2d'); x.font = FONT(100); return Math.min(q.size, q.wide / x.measureText(text).width * 100) }      // строку пишем плотнее, чем она есть в шрифте: в небе тонкие линии теряются
/** размер строки под годом, доля высоты всей надписи: заставка пишет её таким же размером, как небо */
export const share = text => sized(LINE, text) / H
const rgb = h => V(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255))

export class Sign {
  /** cream: небо тёмное, пишем светлым */
  constructor (app, year, line, cream, tilt = false) {
    this.app = app; this.tilt = tilt; this.year = String(year); this.line = { ...LINE, size: sized(LINE, line) }; const c = document.createElement('canvas'); const k = 1.5; c.width = W * k; c.height = H * k; const x = c.getContext('2d'); x.scale(k, k); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; for (const [text, q] of [[this.year, YEAR], [line, LINE]]) { x.font = FONT(sized(q, text)); x.lineWidth = q.wide ? BOLD * 2 : 0; x.lineJoin = 'round'; x.strokeStyle = '#fff'; if (q.wide) x.strokeText(text, W / 2, q.y); x.fillText(text, W / 2, q.y) }
    const t = this.tex = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; this.u = { uText: { value: t }, uInk: { value: rgb(cream ? '#f8efdb' : '#303854') }, uInk2: { value: rgb(cream ? '#e6d9bd' : '#4a577a') }, uSky: { value: rgb(cream ? '#39435e' : '#e4e6e8') }, uGo: { value: 0 }, uLit: { value: 1 } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); this.mesh = still(g, mat(SIGN_V, SIGN_F, { uniforms: this.u, transparent: true, depthWrite: false }), 90); app.scene.add(this.mesh); this.hang()
  }
  /** повесить надпись в небо перед камерой, где она стоит сейчас: деревья и холм её закрывают */
  hang () {
    const { camera } = this.app; camera.updateMatrixWorld(); const F = V(0, 0, -1).applyQuaternion(camera.quaternion); const all = 2 * FAR * Math.tan(camera.fov * Math.PI / 360); const h = this.high = Math.min(all * H / 1620, all * camera.aspect * 0.94 * H / W); const w = h * W / H; const c = this.foot = camera.position.clone().addScaledVector(F, FAR); c.y += all * UP - h; const l = Math.hypot(F.x, F.z)
    // камера смотрит вверх: надпись висит прямо перед ней, а не стоит на горизонте (perehod.js)
    if (this.tilt) { const X = V(1, 0, 0).applyQuaternion(camera.quaternion); const Y = V(0, 1, 0).applyQuaternion(camera.quaternion); const o = camera.position.clone().addScaledVector(F, FAR).addScaledVector(Y, all * 0.03); const q = this.mesh.geometry.attributes.position; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j], n) => { const v = o.clone().addScaledVector(X, i * w / 2).addScaledVector(Y, j * h / 2); q.setXYZ(n, v.x, v.y, v.z) }); q.needsUpdate = true; return }
    const p = this.mesh.geometry.attributes.position; [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([i, j], n) => p.setXYZ(n, c.x - F.z / l * i * w / 2, c.y + j * h, c.z + F.x / l * i * w / 2)); p.needsUpdate = true
  }
  /** где на экране строка q: середина линии, на которой она стоит, и размер шрифта, точки */
  spot (q = YEAR) { const { camera } = this.app; const at = y => { const v = this.foot.clone(); v.y += this.high * (1 - y / H); v.project(camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight, v.z] }; const a = at(q.y); return { x: a[0], y: a[1], size: a[1] - at(q.y - q.size)[1], seen: a[2] < 1 && a[0] > 0 && a[0] < innerWidth && a[1] > 0 && a[1] < innerHeight * 1.3 } }
  gone () { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose() }
}

// где у надписи на странице середина линии, на которой стоят буквы, и какой у неё размер шрифта
function foot (el) { const css = getComputedStyle(el); const size = parseFloat(css.fontSize); const x = document.createElement('canvas').getContext('2d'); x.font = FONT(size); const m = x.measureText(el.textContent); const lay = [el.offsetWidth, el.offsetHeight]; const wide = css.textAlign === 'center' ? lay[0] / 2 : m.width / 2; return { x: wide, y: (lay[1] - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent, size } }
/** поставить надпись на странице точно туда, где та же надпись в небе */
function over (el, q) { const f = foot(el); const box = { x: el.offsetLeft, y: el.offsetTop }; for (let p = el.offsetParent; p; p = p.offsetParent) { box.x += p.offsetLeft; box.y += p.offsetTop } el.style.transformOrigin = `${f.x}px ${f.y}px`; return `translate(${(q.x - box.x - f.x).toFixed(2)}px, ${(q.y - box.y - f.y).toFixed(2)}px) scale(${(q.size / f.size).toFixed(4)})` }

// Небесный цвет заставки, который сходит широкими мазками: под ним проступает деревня. Холст вдвое мельче экрана, каждый мазок кладём один раз
class Veil {
  constructor (box) {
    const c = this.el = document.createElement('canvas'); const k = 0.5; const w = c.width = Math.ceil(innerWidth * k); const h = c.height = Math.ceil(innerHeight * k); c.id = 'loadSky'; const x = this.x = c.getContext('2d'); x.fillStyle = getComputedStyle(box).backgroundColor; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-out'; this.t = 0; this.box = box; this.words = box.querySelectorAll('p')
    const wide = this.wide = Math.max(h, w * 0.6) / 9; const long = wide * 4.2; let s = 7; const r = () => { s = s * 16807 % 2147483647; return s / 2147483647 }; this.list = []
    for (let j = -1; j * wide * 0.5 < h + wide; j++) for (let i = -1; i * long * 0.62 < w + long; i++) { const px = (i + (j % 2) * 0.5 + (r() - 0.5) * 0.5) * long * 0.62; const py = (j + (r() - 0.5) * 0.6) * wide * 0.5; const back = r() < 0.4 ? -1 : 1; this.list.push({ x: px, y: py, dx: long * back * (0.8 + r() * 0.5), dy: long * (r() - 0.62) * 0.28, bend: (r() - 0.5) * wide * 0.7, at: (0.42 * px / w + 0.3 * py / h + r() * 0.5) * 1.15, last: r() * 0.18 + 0.34, hair: Array.from({ length: 17 }, (_, n) => [(n / 16 - 0.5) * wide * 0.95 + (r() - 0.5) * wide * 0.05, r() ** 2 * 0.22, 1 - r() ** 2 * 0.3, wide * (0.045 + r() * 0.05)]) }) }
    box.prepend(c); box.classList.add('strokes')
  }
  step (dt) {
    const { x } = this; const was = this.t; this.t += dt; let live = false
    for (const q of this.list) { const at = t => Math.min(Math.max((t - q.at) / q.last, 0), 1); const a = at(was); const b = at(this.t); if (b < 1) live = true; if (a === b) continue; const n = Math.max(1, Math.ceil((b - a) * 8))
      for (const [off, from, to, thick] of q.hair) { const pos = f => [q.x + q.dx * f, q.y + off + q.dy * f + q.bend * Math.sin(f * Math.PI)]; const go = v => from + (to - from) * v; x.lineWidth = thick * 1.5; x.beginPath(); x.moveTo(...pos(go(a))); for (let i = 1; i <= n; i++) x.lineTo(...pos(go(a + (b - a) * i / n))); x.stroke() } }
    // буквы заставки уходят, когда за ними уже видны те же буквы в небе
    this.words.forEach(p => { p.style.opacity = 1 - smooth(1.05, 1.5, this.t) }); if (live) return true; this.el.remove(); this.box.classList.remove('strokes'); return false
  }
}

// Вход в год. Пока деревня грузится, год на заставке пишется краской; потом небо заставки сходит мазками, под ним деревня, а год остаётся висеть над ней. Камера стоит чуть выше обычного.
// Через несколько секунд год тает в облаках, а в углу его пишут маленьким, как художник подписывает картину; камера тем временем опускается на своё место. Тронул зритель что угодно: камера его
const HOLD = 5.4; const MELT = 2.6; export const FROM = [[-6, -165, 24], [45, 0, 43]]
export class Entry {
  constructor (app, line, cream, wait = false, from = FROM) {
    this.app = app; this.wait = wait; this.t = 0; this.out = 0; this.then = () => {}; const [p, t] = from; app.rig.put(V(p[0], p[2], -p[1]), V(t[0], t[2], -t[1])); app.rig.lock = wait; this.sign = new Sign(app, app.year, line, cream); document.body.classList.add('entry'); this.meet(); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.veil = new Veil(document.querySelector('#load'))
  }
  /** заставка и небо: год и строка в одном и том же месте */
  meet () { for (const [id, q] of [['#loadYear', YEAR], ['#loadLine', this.sign.line]]) { const el = document.querySelector(id); el.style.transform = over(el, this.sign.spot(q)) } }
  resize () { if (!this.out) { this.sign.hang(); this.meet() } }
  step (dt) {
    dt = Math.min(dt, 0.1); if (this.veil && !this.veil.step(Math.min(dt, 0.05))) this.veil = null
    if (!this.out) { this.t += dt; if (this.t > HOLD && !this.wait) this.leave(false); return true }
    this.out += dt; this.sign.u.uGo.value = Math.min(this.out / MELT, 1); if (this.out < MELT || this.veil) return true; this.sign.gone(); return false
  }
  /** own: зритель сам взялся за камеру. У года с фильмом (wait) год висит в небе, пока не нажали «Начать» */
  leave (own) {
    if (this.out) return; this.out = 1e-4; const { classList } = document.body; classList.remove('entry')
    if (!this.app.calm) { classList.add('signing'); document.querySelector('#name').addEventListener('animationend', () => classList.remove('signing'), { once: true }) }
    this.then(own)
  }
}

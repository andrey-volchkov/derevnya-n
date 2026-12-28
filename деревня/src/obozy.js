// Возы и бричка на большой дороге. Тела, походка и поклажа готовятся в prep/obozy.py, здесь: кто куда едет, где он в секунду t, тень и рисование.
// Все места считаются от времени, без памяти: в любую секунду известно, где каждый воз, поэтому и звук, и люди на возах берут место отсюда.
import { T, U, V, mat, quads, still, table } from './core.js'

const LIFT = 0.045; const CAPS = 22; const SHADE = 2 + CAPS * 2; const LANE = 1.75; const PASS = 3.1      // своя колея от середины дороги и насколько бричка уходит в сторону при обгоне, метры
export const PACE = 1.22; const FAST = 4.1 // шаг воза и рысь брички, м/с

const LOW = 0.34   // на сколько настил саней ниже телеги (prep/obozy.py)
const PARTY = { from: 292, to: 862, start: 566, v: 0.42 }      // партия пленных: по какому куску большой дороги идёт, где голова в нулевую секунду, метры от северного конца, и как быстро
const STUCK = 523.4 // где на большой дороге встали возы за каретой, метры от северного конца
// Кто едет. to: 1 на юг, -1 на север; at сколько метров дороги уже позади в нулевую секунду; load поклажа; horse масть; duga краска дуги
// stands: стоит на дороге и ждёт, места не меняет
// sled: сани вместо телеги, поклажа та же, но ниже. party: едут за партией пленных, сколько метров от её головы; guests: кто ещё на возу, spot: вперёд, вверх, вправо
// man: 'сидит' на передке, 'идёт' рядом с лошадью, 'спит' на сене (только load: 'seno'), нет: лошадь привязана к передней телеге
const BAY = ['#8a5434', '#231812']; const RED = ['#a5613a', '#b98a5a']; const DARK = ['#4a3428', '#1c1512']; const GREY = ['#a9a297', '#6f6962']; const DUN = ['#b08e62', '#3a2a1e']
export const ROAD = {
  1800: [
    // за каретой, которая ждёт свинью, встали двое. Мужик на сене уже спит
    { stands: true, to: 1, at: STUCK, load: 'meshki', horse: GREY, duga: '#8d7350', man: { who: 'muzhik', act: 'sidit' } }, { stands: true, to: 1, at: STUCK - 9.5, load: 'seno', horse: BAY, duga: '#8d7350', man: { who: 'muzhik', act: 'spit', dye: { top: '#ead9b8', low: '#8f9bb8', hat: '#6b5a4c' } } },
    // встречные едут мимо: зерно на север, потом короб с товаром
    { to: -1, at: 330, load: 'meshki', horse: DARK, duga: '#8a4a36', man: { who: 'muzhik', act: 'idti' } }, { to: -1, at: 320, load: 'meshki', horse: RED, duga: '#8d7350', man: { who: 'muzhik', act: 'sidit' } }, { to: -1, at: 310, load: 'meshki', horse: DUN, duga: '#8d7350', man: { who: 'muzhik', act: 'idti' } },
    { to: -1, at: 800, load: 'korob', horse: BAY, duga: '#8a4a36', man: { who: 'starik', act: 'sidit' } }
  ],
  1812: [
    // за партией сани: на соломе двое, кто идти уже не может
    { sled: true, party: 31, to: 1, at: 0, load: 'soloma', horse: BAY, duga: '#8d7350', man: { who: 'muzhik', act: 'pravit' }, guests: [{ who: 'plennyi_b', act: 'sneg', look: 1, sneg: 0.6, spot: [-0.15, 0.60, 0.1] }, { who: 'plennyi', act: 'sneg', look: 2, sneg: 0.7, mirror: true, spot: [-0.95, 0.60, -0.08] }] },
    // встречные сторонятся: дрова, сено, мешки
    { sled: true, to: -1, at: 395, load: 'drova', horse: DUN, duga: '#8a4a36', man: { who: 'muzhik', act: 'idti' } }, { sled: true, to: -1, at: 384, load: 'drova', horse: GREY, duga: '#8d7350', man: { who: 'muzhik', act: 'idti' } },
    { sled: true, to: -1, at: 170, load: 'seno', horse: RED, duga: '#8d7350', man: { who: 'muzhik', act: 'pravit' } }, { sled: true, to: -1, at: 730, load: 'meshki', horse: DARK, duga: '#8a4a36', man: { who: 'starik', act: 'idti' } }
  ],
  1837: [
    // дорогу перед наследником чистят от возов: успевают проехать последние. Бричка с чиновником скачет вперёд
    { to: -1, at: 372, load: 'meshki', horse: DARK, duga: '#8a4a36', man: { who: 'muzhik', act: 'idti' } }, { to: -1, at: 362, load: 'seno', horse: RED, duga: '#8d7350', man: { who: 'muzhik', act: 'spit', dye: { top: '#ead9b8', low: '#8f9bb8', hat: '#6b5a4c' } } },
    { to: 1, at: 205, load: 'snopy', horse: BAY, duga: '#8d7350', man: { who: 'muzhik', act: 'sidit' } }, { to: -1, at: 740, load: 'korob', horse: GREY, duga: '#8a4a36', man: { who: 'starik', act: 'sidit' } },
    { fast: true, to: 1, at: 100, horse: DARK, duga: '#b5472a', man: { who: 'muzhik', act: 'sidit' }, guest: { who: 'starik', act: 'sidit', dye: { top: '#3e4a5c' } } }
  ],
  1861: [
    // весна, старое зерно везут на мельницу, навстречу соль и рыба; дрова на кирпич
    { to: -1, at: 372, load: 'meshki', horse: DARK, duga: '#8a4a36', man: { who: 'muzhik', act: 'idti' } }, { to: -1, at: 362, load: 'meshki', horse: RED, duga: '#8d7350', man: { who: 'muzhik', act: 'sidit' } }, { to: -1, at: 352, load: 'korob', horse: GREY, duga: '#2f6a78', man: { who: 'muzhik', act: 'idti' } },
    { to: 1, at: 205, load: 'seno', horse: BAY, duga: '#8d7350', man: { who: 'muzhik', act: 'spit', dye: { top: '#ead9b8', low: '#8f9bb8', hat: '#6b5a4c' } } }, { to: 1, at: 640, load: 'korob', horse: DUN, duga: '#8a4a36', man: { who: 'starik', act: 'sidit' } },
    // бричка: чиновник объезжает деревни, растолковывает бумагу
    { fast: true, to: 1, at: 100, horse: DARK, duga: '#b5472a', man: { who: 'muzhik', act: 'sidit' }, guest: { who: 'starik', act: 'sidit', dye: { top: '#3e4a5c' } } }
  ],
  1873: [
    // чугунка отобрала извоз: возов вдвое меньше, чем в 1861-м. Соль ещё везут, старик дремлет на сене, кто-то едет порожняком
    { to: -1, at: 372, load: 'korob', horse: GREY, duga: '#2f6a78', man: { who: 'muzhik', act: 'idti' } }, { to: 1, at: 205, load: 'seno', horse: BAY, duga: '#8d7350', man: { who: 'muzhik', act: 'spit', dye: { top: '#ead9b8', low: '#8f9bb8', hat: '#6b5a4c' } } },
    { to: 1, at: 690, load: 'meshki', horse: DUN, duga: '#8a4a36', man: { who: 'starik', act: 'sidit' } }
  ],
  1886: [
    // к зиме: сено, мешки на мельницу, короб с городским товаром
    { to: -1, at: 372, load: 'meshki', horse: GREY, duga: '#8d7350', man: { who: 'muzhik', act: 'idti' } }, { to: -1, at: 362, load: 'korob', horse: BAY, duga: '#8a4a36', man: { who: 'muzhik', act: 'idti' } },
    { to: 1, at: 205, load: 'seno', horse: DARK, duga: '#8d7350', man: { who: 'muzhik', act: 'pravit' } }, { to: 1, at: 690, load: 'meshki', horse: DUN, duga: '#8a4a36', man: { who: 'starik', act: 'idti' } }
  ],
  1898: [
    // снопы с дальнего поля
    { to: 1, at: 512, load: 'snopy', horse: BAY, duga: '#b5472a', man: { who: 'muzhik', act: 'idti' } }, { to: 1, at: 502.6, load: 'snopy', horse: DUN, duga: '#8d7350', man: { who: 'baba', act: 'sidit' } }, { to: 1, at: 493, load: 'snopy', horse: DARK, duga: '#2f6a78', man: { who: 'paren', act: 'idti' } },
    // зерно в мешках на мельницу и порожняя телега домой
    { to: -1, at: 372, load: 'meshki', horse: GREY, duga: '#b5472a', man: { who: 'muzhik', act: 'sidit' } }, { to: -1, at: 362, load: 'meshki', horse: BAY, duga: '#8d7350', man: { who: 'muzhik', act: 'idti' } },
    { to: 1, at: 205, load: 'seno', horse: RED, duga: '#8d7350', man: { who: 'muzhik', act: 'spit', dye: { top: '#e8604a', low: '#64708f', hat: '#6e5f54' } } },
    { to: -1, at: 740, load: 'korob', horse: DUN, duga: '#2f6a78', man: { who: 'muzhik', act: 'sidit' } },
    // бричка: кучер на козлах, седок сзади
    { fast: true, to: -1, at: 100, horse: DARK, duga: '#b5472a', man: { who: 'muzhik', act: 'sidit' }, guest: { who: 'starik', act: 'sidit' } }
  ]
}
// Пахарь: кольцо борозд, лошадь без телеги (bare), за ней человек с сохой
const FURROWS = { way: [[86.4, -4.6], [86.2, -8], [86.2, -13], [86.6, -17], [89.2, -19.6], [92, -17], [92.3, -13], [92.2, -8], [92, -4.6], [89.2, -2]], horse: DUN, man: { who: 'muzhik', act: 'pahat', dye: { top: '#ffffff', low: '#8f9bb8' } } }
export const FIELD = { 1800: FURROWS, 1861: { ...FURROWS, horse: BAY, man: { who: 'muzhik', act: 'pahat', dye: { top: '#f0dcd0', low: '#6b6a78' } } }, 1873: { ...FURROWS, way: [[86.2, -1], [86, -4], [86, -7.4], [86.4, -10.4], [89, -12.8], [91.8, -10.4], [92.1, -7.4], [92, -4], [91.8, -1], [89, 1.6]], horse: GREY, man: { who: 'muzhik', act: 'pahat', dye: { top: '#e9e0cc', low: '#5a5a66' } } } }
// кого слышно: у «Звука» четыре воза и бричка, отдаём им места настоящих. Каравану хватает одного голоса на весь
const VOICE = [1, 3, 5, 6]

const TURN = 'vec2 bend(vec2 p, vec2 o, float a) { vec2 d = p - o; float c = cos(a), s = sin(a); return o + vec2(d.x * c - d.y * s, d.x * s + d.y * c); }'
// iAt: место на земле и уклон вперёд; iGo: куда смотрит (синус, косинус), крен вбок, путь в метрах; iUse: масть или краска, грива, строка походки
export const TEAM_V = TURN + /* glsl */`uniform highp sampler2D uGait; uniform float uHalf, uHorse, uKind, uDry; uniform vec2 uBend[8]; in vec4 position, aN, aC, aJ, iAt, iGo, iUse; out vec3 vP, vN, vC; out vec2 vU; out float vA, vK;
vec4 step_(int k) { float f = iUse.z - floor(iUse.z); int r = int(iUse.z), b = r / 32 * 32; return mix(texelFetch(uGait, ivec2(k, r), 0), texelFetch(uGait, ivec2(k, b + (r - b + 1) % 32), 0), f); }
vec3 dye(float d) { return vec3(floor(d / 65536.), mod(floor(d / 256.), 256.), mod(d, 256.)) / 255.; }
void main() { vec3 p = position.xyz * uHalf, n = aN.xyz / 127., w = aJ.yzw / 255.; int j = int(aJ.x + .5); vec4 body = step_(4);
  if (j == 7) { float a = -iGo.w / (aJ.z / 250.); vec2 o = vec2(aJ.y / 50. - 2.5, aJ.z / 250.); p.xy = bend(p.xy, o, a); n.xy = bend(n.xy, vec2(0.), a); }
  if (j >= 1 && j <= 4) { vec4 a = step_(j - 1); int b = j > 2 ? 4 : 0; vec3 r = a.xyz * w; p.xy = bend(p.xy, uBend[b + 2], r.z); p.xy = bend(p.xy, uBend[b + 1], r.y); p.xy = bend(p.xy, uBend[b], r.x); n.xy = bend(n.xy, vec2(0.), r.x + r.y + r.z); p.y += body.x; }
  else if (j == 5) { p.xy = bend(p.xy, vec2(.60 + (uKind > .5 ? 0. : uHorse), 1.25), body.y * w.x); p.y += body.x; } else if (j == 6) { p.z += body.z * w.x * .9; p.y += body.x; } else if (uKind > .5) p.y += body.x + body.w * p.x;
  float off = uKind > .5 ? uHorse : 0.; p.x += off; vec3 F = vec3(iGo.y, 0., -iGo.x), S = vec3(iGo.x, 0., iGo.y); vP = iAt.xyz + F * p.x + S * p.z; vP.y += p.y + iAt.w * p.x + iGo.z * p.z; vN = normalize(F * n.x + S * n.z + vec3(0., n.y, 0.)); vC = toLin(aC.rgb) * (aN.w > 1.5 ? toLin(dye(iUse.y)) : aN.w > .5 ? toLin(dye(iUse.x)) : vec3(1.)); vC = mix(vC, dot(vC, vec3(.33)) * vec3(1.12, .92, .62), uDry); vU = position.xy * uHalf + position.z * uHalf * .37; vA = position.w; vK = 0.;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); vec3 E = uEye - vP; float e = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(vP + E / e * min(.16, e * .2), 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
export const TEAM_F = /* glsl */`in vec3 vP, vN, vC; in vec2 vU; in float vA, vK; out vec4 o;
void main() { vec3 n = normalize(vN), E = normalize(uEye - vP), k = texture(uDaub, vU / 1.25).rgb; if (dot(n, E) < 0.) n = -n; float g = dot(vC, vec3(.33)); vec3 a = mix(vec3(g), vC, 1.1) * 1.08; o = vec4(paint(a, n, sunSoft(vP + n * .10, .07) * cloud(vP.xz), mix(.36, 1., vA), mix(vec2(.5), k.rb, .75), vP), 1.); }`

const pack = h => parseInt(h.slice(1), 16); const wrap = (x, n) => (x % n + n) % n; const hump = (x, a, b, c, d) => { const q = (u, v) => { const t = Math.min(1, Math.max(0, (x - u) / (v - u))); return t * t * (3 - 2 * t) }; return q(a, b) * (1 - q(c, d)) }
const numbers = (w, h) => { const t = new T.DataTexture(new Float32Array(w * h * 4), w, h, T.RGBAFormat, T.FloatType); t.internalFormat = 'RGBA32F'; t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t }

/** середина большой дороги гладкой линией, с севера на юг; длина в метрах */
class Line {
  constructor (points) { this.c = new T.CatmullRomCurve3(points.map(([x, y]) => V(x, 0, -y)), false, 'centripetal'); this.c.arcLengthDivisions = 1200; this.long = this.c.getLength(); this.n = 2400; this.p = this.c.getSpacedPoints(this.n) }
  at (s, out) { const k = (this.loop ? wrap(s / this.long, 1) : Math.min(1, Math.max(0, s / this.long))) * this.n; const i = Math.min(this.n - 1, Math.floor(k)); return out.lerpVectors(this.p[i], this.p[i + 1], k - i) }
}

export class Teams {
  /** loop: дорога замкнута в кольцо, как у пахаря, и едут ровно по её середине */
  constructor (pk, land, road, list, loop = false) {
    const info = this.info = pk.head.obozy; this.land = land; this.line = new Line(road); this.loop = this.line.loop = loop; this.near = 1; this.meshes = []; this.gait = pk.arr('gait'); const gait = table(this.gait, 5); const bends = info.bends.flatMap(q => q.map(([x, y]) => new T.Vector2(x, y)))
    this.teams = list.map((o, row) => ({ ...o, row, from: o.at, pace: o.stands ? 0 : o.fast ? FAST : PACE, ball: new T.Sphere(V(0, 0, 0), 4.2), place: V(0, 0, 0), hind: V(0, 0, 0), horse: { at: V(0, 0, 0) }, tail: { at: V(0, 0, 0) }, sin: 0, cos: 1, tilt: 0, roll: 0, way: 0, dye: [pack(o.duga), pack(o.horse[0]), pack(o.horse[1])], parts: ['loshad', ...(o.bare ? [] : o.fast ? ['brichka', 'sbruya2', 'bubency'] : o.sled ? ['sani', 'sbruya3', o.load + '_s'] : ['telega', 'sbruya', o.load])] })); const need = {}; for (const t of this.teams) for (const k of t.parts) need[k] = (need[k] || 0) + 1
    this.kinds = new Map(Object.entries(need).map(([name, count]) => {
      const I = info.kinds[name]; let from = 0; const m = mat(TEAM_V, TEAM_F, { uniforms: { uGait: { value: gait }, uHalf: { value: I.half }, uHorse: { value: info.horse }, uKind: { value: name === 'loshad' ? 1 : 0 }, uBend: { value: bends }, uDry: { value: name === 'seno_s' ? 1 : 0 } } }); const lods = I.n.map(n => {
        const g = new T.InstancedBufferGeometry(); for (const [a, k] of [['position', 'p'], ['aN', 'n'], ['aC', 'c'], ['aJ', 'j']]) g.setAttribute(a, pk.at(`${name}.${k}`)); g.setIndex(pk.at(name + '.i')); g.setDrawRange(from * 3, n * 3); from += n
        for (const k of ['iAt', 'iGo', 'iUse']) { const a = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a) } g.instanceCount = 0; const q = still(g, m, 63); q.visible = false; return q }); this.meshes.push(...lods); return [name, { lods, n: [0, 0, 0], horse: name === 'loshad' }]
    }))
    this.caps = numbers(SHADE, list.length); this.axes = [V(0, 0, 0), V(0, 0, 0)]
  }
  /** тень рисует та же краска, что у людей: берём её у них, меняем только список палочек */
  shadow (folk) { const q = folk.shade.material; const same = Object.fromEntries(['glslVersion', 'vertexShader', 'fragmentShader', 'side', 'depthWrite', 'blending', 'blendEquation', 'blendSrc', 'blendDst', 'blendSrcAlpha', 'blendDstAlpha'].map(k => [k, q[k]])); const m = new T.RawShaderMaterial({ ...same, uniforms: { ...q.uniforms, uCaps: { value: this.caps } } }); this.shade = still(quads(1, 0, this.teams.length), m, 62); this.meshes.push(this.shade) }
  /** место на дороге в s метрах от начала пути воза, на side метров правее середины */
  along (o, s, side, out) { const k = o.to > 0 ? s : this.line.long - s; this.line.at(k - 0.6, a1); this.line.at(k + 0.6, a2); const l = Math.hypot(a2.x - a1.x, a2.z - a1.z) || 1; const x = (a2.x - a1.x) / l * o.to; const z = (a2.z - a1.z) / l * o.to; this.line.at(k, out); out.x -= z * side; out.z += x * side; return out }
  /** насколько правее середины едет тот, кто обгоняет возы, в s метрах от начала пути */
  aside (o, s, t) { const L = this.line.long; let side = LANE; for (const q of this.teams) if (!q.fast && q.to === o.to) { const gap = wrap(s - wrap(q.from + q.pace * t, L) + L / 2, L) - L / 2; side = Math.max(side, LANE + PASS * hump(gap, -26, -11, 9, 24)) } return side }
  /** где воз в секунду t: место между осями, направление, уклон, пройденный путь */
  where (o, t) {
    const L = this.line.long; const d = o.party ? this.party(t, o.party) : o.from + o.pace * t; const s = wrap(d, L); o.way = d; const side = this.loop ? 0 : o.fast ? this.aside(o, s, t) : LANE
    const h = this.info.horse; this.along(o, s, side, o.hind); this.along(o, s + h, side, a3); const l = Math.hypot(a3.x - o.hind.x, a3.z - o.hind.z) || 1; const x = (a3.x - o.hind.x) / l; const z = (a3.z - o.hind.z) / l; o.cos = x; o.sin = -z; const p = o.place.copy(o.hind)
    // уклон по двум опорам: под возом и под лошадью, крен по колёсам
    const g = (a, b) => this.land.height(p.x + x * a - z * b, p.z + z * a + x * b); const y0 = (g(0.85, 0.74) + g(0.85, -0.74) + g(-0.8, 0.74) + g(-0.8, -0.74)) / 4; const y1 = (g(h + 0.5, 0) + g(h - 0.6, 0)) / 2; p.y = y0 + LIFT; o.tilt = (y1 - y0) / h; o.roll = (g(0, 0.74) - g(0, -0.74)) / 1.48
    o.horse.at.set(p.x + x * (h + 0.35), p.y + o.tilt * h, p.z + z * (h + 0.35)); o.tail.at.set(p.x - x * 0.3, p.y + 0.4, p.z - z * 0.3); const I = this.info; const f = wrap(d / I.stride[o.fast ? 1 : 0] + o.row * 0.37, 1) * I.frames; o.step = Math.min(f, I.frames - 0.001) + (o.fast ? I.frames : 0)
    o.show = this.loop || !this.hush && (o.party ? this.inside(s) : Math.min(1, s / 4, (L - s) / 8) > 0); return o
  }
  // hush: дорога пуста, никого не видно
  /** сколько метров дороги позади у того, кто идёт в партии пленных на back метров позади головы. Прошли весь кусок: начинают сначала, там, где их не видно */
  party (t, back) { const q = PARTY; return q.from + wrap(q.start - q.from + q.v * (t - (this.began ??= t)) - back, q.to - q.from) }
  inside (s) { return !this.hush && s > PARTY.from + 3 && s < PARTY.to - 3 }
  /** голову партии поставить на s метров дороги */
  lead (s, t) { this.began = t - (s - PARTY.start) / PARTY.v }
  /** точка воза (вперёд, вверх, вправо) в мире */
  point (o, x, y, z, out) { return out.set(o.place.x + o.cos * x + o.sin * z, o.place.y + y + o.tilt * x + o.roll * z, o.place.z - o.sin * x + o.cos * z) }
  update (t, eye, frustum) {
    const S = U.uSun.value; const [X, Y] = this.axes; X.set(-S.z, 0, S.x).normalize(); Y.crossVectors(S, X); const flat = S.y / Math.hypot(S.x, S.z); const c = this.caps.image.data; const h = this.info.horse; const legs = this.info.legy
    for (const o of this.teams) {
      this.where(o, t); this.point(o, 1.2, 1.1, 0, o.ball.center); o.d = eye ? o.ball.center.distanceTo(eye) : 1; o.seen = o.show && (!frustum || frustum.intersectsSphere(wide.set(o.ball.center, 3.4 + 2.2 / flat))); let i = o.row * SHADE * 4; if (!o.seen) { c[i + 12] = 0; continue }
      const tall = o.load === 'seno' && !o.sled ? 2.4 : 2.1; const long = tall / flat; const nx = -(o.tilt * o.cos + o.roll * o.sin); const nz = o.tilt * o.sin - o.roll * o.cos; const nl = Math.hypot(nx, 1, nz); const L = Math.hypot(S.x, S.z); const x = -S.x / L * long * 0.5; const z = -S.z / L * long * 0.5; const mx = o.place.x + o.cos * 1.25; const mz = o.place.z - o.sin * 1.25; const my = o.place.y + o.tilt * 1.25
      // прямоугольник накрывает воз с лошадью вдоль дороги и длину тени
      const u = Math.abs(o.cos * S.x - o.sin * S.z) / L; const v = Math.sqrt(Math.max(0, 1 - u * u)); let up = 0; for (const [e, f] of [[0, 0.5], [0, 1], [0, 1.6], [3.4, 0.5], [-2.2, 0.5], [3.4, 1.4], [-2.2, 1.4]]) { const px = o.cos * e + x * f; const pz = -o.sin * e + z * f; up = Math.max(up, this.land.height(mx + px, mz + pz) - my + nx * px + nz * pz) } // на переломе дороги тень приподнята, чтобы не ушла под землю
      c.set([mx + x, my + 0.01 + Math.min(0.22, up) - (nx * x + nz * z), mz + z, long * 0.5 + 3.3 * u + 1.0 * v + 0.3, nx / nl, 1 / nl, nz / nl, 3.3 * v + 1.0 * u + 0.3], i); i += 8; let n = 0
      const put = (a, b, r0, r1) => { if (n++ >= CAPS) return; c[i++] = a.dot(X); c[i++] = a.dot(Y); c[i++] = b.dot(X); c[i++] = b.dot(Y); c[i++] = r0; c[i++] = r1; c[i++] = a.dot(S); c[i++] = b.dot(S) }; const stick = (p, q, r0, r1 = r0) => put(this.point(o, ...p, a1), this.point(o, ...q, a2), r0, r1); const bob = this.cell(o, 4)[0]
      stick([h - 0.55, 1.12 + bob, 0], [h + 0.48, 1.08 + bob, 0], 0.29, 0.27); stick([h + 0.60, 1.22 + bob, 0], [h + 1.0, 1.68 + bob, 0], 0.17, 0.11); stick([h + 1.02, 1.68 + bob, 0], [h + 1.33, 1.41 + bob, 0], 0.10, 0.07)
      if (o.sled) for (const s of [-1, 1]) stick([-1.5, 0.2, s * 0.46], [1.5, 0.3, s * 0.46], 0.14, 0.12); else if (!o.bare) for (const s of [-1, 1]) for (const [a, r] of o.fast ? [[0.94, 0.42], [-0.76, 0.54]] : [[0.86, 0.40], [-0.80, 0.46]]) stick([a - r * 0.4, r, s * 0.72], [a + r * 0.4, r, s * 0.72], r * 0.62)
      const box = o.fast ? [[-0.75, 0.95, 0.42], [0.85, 0.95, 0.12]] : o.load === 'seno' ? [[-1.0, 1.45, 0.62], [0.25, 1.45, 0.62]] : o.load === 'snopy' ? [[-1.05, 1.35, 0.52], [0.30, 1.35, 0.50]] : o.load === 'soloma' ? [[-1.2, 0.89, 0.12], [0.9, 0.89, 0.12]] : o.load === 'drova' ? [[-1.2, 1.17, 0.34], [0.8, 1.17, 0.34]] : o.load === 'meshki' ? [[-1.1, 1.05, 0.36], [0.25, 1.05, 0.34]] : [[-1.2, 0.92, 0.22], [1.1, 0.92, 0.22]]; const drop = o.sled ? LOW : 0; if (!o.bare) for (const s of [-1, 1]) stick([box[0][0], box[0][1] - drop, s * 0.32], [box[1][0], box[1][1] - drop, s * 0.32], box[0][2], box[1][2])
      for (let k = 0; k < 4; k++) { const [p0, p1, p2] = this.leg(o, k); const s = (k % 2 ? 1 : -1) * legs[k >> 1]; stick([h + p0[0], p0[1], s], [h + p1[0], p1[1], s], 0.085, 0.055); stick([h + p1[0], p1[1], s], [h + p2[0], p2[1], s], 0.05, 0.05) }
      for (const [sx, sy, sz, lies] of o.riders || []) lies ? stick([sx - 0.72, sy + 0.12, sz], [sx + 0.55, sy + 0.10, sz], 0.16, 0.12) : stick([sx, sy + 0.05, sz], [sx + 0.05, sy + 0.62, sz], 0.16, 0.12); if (n < CAPS) c[i + 4] = 0
    }
    this.caps.needsUpdate = true
  }
  cell (o, k) { const r = Math.floor(o.step); const b = Math.floor(r / 32) * 32; const f = o.step - r; const A = (r * 5 + k) * 4; const B = ((b + (r - b + 1) % 32) * 5 + k) * 4; return [0, 1, 2].map(i => this.gait[A + i] * (1 - f) + this.gait[B + i] * f) }
  /** где сейчас плечо, колено и копыто ноги k */
  leg (o, k) { const R = this.info.bends[k >> 1]; const a = this.cell(o, k); const bob = this.cell(o, 4)[0]; const turn = (p, q, g) => { const x = p[0] - q[0]; const y = p[1] - q[1]; return [q[0] + x * Math.cos(g) - y * Math.sin(g), q[1] + x * Math.sin(g) + y * Math.cos(g)] }; const knee = turn(R[1], R[0], a[0]); const hoof = turn(turn(turn(R[3], R[2], a[2]), R[1], a[1]), R[0], a[0]); return [[R[0][0], R[0][1] + bob], [knee[0], knee[1] + bob], [hoof[0], hoof[1] + bob]] }
  pick (near = this.near) {
    for (const k of this.kinds.values()) k.n.fill(0); let any = 0
    for (const o of this.teams) { if (!o.seen) continue; any++; const l = o.d < 26 * near ? 0 : o.d < 75 * near ? 1 : 2; for (const name of o.parts) { const k = this.kinds.get(name); const { iAt, iGo, iUse } = k.lods[l].geometry.attributes; const i = k.n[l]++; iAt.setXYZW(i, o.place.x, o.place.y, o.place.z, o.tilt); iGo.setXYZW(i, o.sin, o.cos, o.roll, o.way % 1000); iUse.setXYZW(i, k.horse ? o.dye[1] : o.dye[0], o.dye[2], o.step, 0) } }
    for (const { lods, n } of this.kinds.values()) lods.forEach((q, i) => { const g = q.geometry; g.instanceCount = n[i]; q.visible = n[i] > 0; if (q.visible) for (const k of ['iAt', 'iGo', 'iUse']) g.attributes[k].needsUpdate = true })
    if (this.shade) this.shade.visible = any > 0; return any
  }
  /** люди при возах: строки для списка жителей. ride: какой воз и где на нём */
  crew () {
    const out = []; for (const o of this.teams) {
      o.riders = []; const put = (q, spot) => { if (!q) return; const lies = q.act === 'spit'; const sits = lies || /^(sidit|pravit|sneg)/.test(q.act); if (lies) spot = [-0.30, 2.06, -0.36]; out.push({ ...q, at: [0, 0], az: 0, bench: false, late: o.row * 1.7, ride: { team: o, spot: sits ? spot : [this.info.horse - 0.5, 0, -1.28], sits, lies } }); if (sits) o.riders.push([...spot, lies]) }
      if (o.bare) { out.push({ ...o.man, at: [0, 0], az: 0, late: 0, ride: { team: o, spot: [this.info.horse - 2.75, 0, 0] } }); continue }      // пахарь идёт за лошадью, соха его
      put(o.man, o.fast ? [0.72, 1.13, 0] : [1.06, 0.76 - (o.sled ? LOW : 0), -0.12]); put(o.guest, [-0.66, 0.96, -0.12]); for (const { spot, ...q } of o.guests || []) put(q, spot)
    } return out
  }
  /** откуда слышно партию пленных: голова, середина, хвост */
  tramp (i) { const s = this.party(U.uTime.value, 2 + i * 13); if (!this.inside(s)) return null; this.line.at(s, a1); return [a1.x, -a1.z] }
  /** откуда слышно: воз номер i или бричка, метры карты */
  voice (i, fast) { const goes = this.teams.filter(q => q.pace && !q.fast); const o = fast ? this.teams.find(q => q.fast) : this.teams.length > Math.max(...VOICE) ? this.teams[VOICE[i % VOICE.length]] : goes[i * (goes.length - 1) % goes.length]; return o && o.show ? [o.place.x, -o.place.z] : null }
}
const a1 = V(0, 0, 0); const a2 = V(0, 0, 0); const a3 = V(0, 0, 0); const wide = new T.Sphere()

// Земля у постоялого двора. На карте там голое рыжее пятно, поэтому сюда ложатся свои мазки: колеи обозов и съезды ко двору, гребни грязи по их краям, следы копыт, комья, камешки, трава между колеями,
// а после дождя лужи, в которых видно небо и сам двор. Мазки лежат на семь сантиметров выше земли: ниже их закрывают мазки самой земли (meadow в strokes.js).
import { Dabs, T, V, lin, mat, mirror, rng, still } from './core.js'
import { setMat } from './strokes.js'
import { PARAD, roadX } from './pobelka.js'
import { INN } from './veshchi.js'

// по годам. wet: сколько луж, damp: насколько земля сырая, grass: сколько травы между колеями. deep: колеи мельче обычного. snow: дорога накатана по снегу, вместо пыли и камешков снежные комья и навоз.
// swept: дорогу вымели к проезду наследника, колеи, взмахи метлы и лужи рисует pobelka.js, отсюда только трава, камешки и натоптанное у двора
const YEARS = { 1800: { wet: 0, damp: 0.25, grass: 0.55 }, 1812: { wet: 0, damp: 0.5, grass: 0, snow: true }, 1837: { wet: 0, damp: 0, grass: 0.35, swept: true }, 1861: { wet: 5, damp: 0.5, grass: 0.5 }, 1873: { wet: 8, damp: 0.7, grass: 0.45 }, 1886: { wet: 4, damp: 0.55, grass: 0.5 }, 1898: { wet: 0, damp: 0, grass: 0.5 } }
// где вообще рисуем: от въезда до поворота за двором, метры карты
const BOX = [84, -78, 124, 16]; const MID = [104, -26]; const LIFT = 0.075
// лужи: x, y, вдоль дороги, поперёк. Первые самые заметные
const POOLS = [[103.6, -28.2, 2.3, 0.62], [107.8, -23.2, 1.7, 0.62], [99.7, -31.6, 1.25, 0.36], [106.4, -15.2, 2.0, 0.5], [109.6, -29.2, 1.1, 0.4], [104.9, -20.2, 1.5, 0.34], [108.6, -6.2, 1.9, 0.6], [97.0, -44.6, 1.8, 0.5]]

const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
const noise = (x, y) => { const i = Math.floor(x); const j = Math.floor(y); let u = x - i; let v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v }
const fbm = (x, y) => noise(x, y) * 0.6 + noise(x * 2.3 + 7, y * 2.3 + 3) * 0.28 + noise(x * 5.1 + 1, y * 5.1 + 9) * 0.12

/** ломаная через точки, гладкая, с шагом step: [x, y, направление, сколько пройдено] */
function curve (pts, step) {
  const v = pts.map(p => new T.Vector3(p[0], p[1], 0)); const c = new T.CatmullRomCurve3(v, false, 'centripetal'); const L = c.getLength(); const n = Math.max(2, Math.round(L / step)); const out = []
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n); const t = c.getTangentAt(i / n); out.push([p.x, p.y, Math.atan2(t.y, t.x), L * i / n]) } return out
}
// по чему ездят: середина колеи, насколько она наезжена, сколько в ней травы. Главная колея идёт по дороге, рядом вторая, где разъезжаются встречные, и старая, уже зарастает; два съезда ведут к воротам и к коновязи
const along = (y0, y1, off) => { const p = []; for (let y = y0; y <= y1; y += 4) p.push([roadX(y) + off(y), y]); return p }
const TRACKS = [
  { at: along(-78, 16, y => 0.35 * Math.sin(y / 11) + 0.2 * Math.sin(y / 4.7)), deep: 1, mid: 0.8 },
  { at: along(-78, 16, y => -2.55 + 0.5 * Math.sin(y / 14 + 2) + 0.25 * Math.sin(y / 5.3)), deep: 0.8, mid: 1 },
  { at: along(-58, 10, y => -5.4 + 0.9 * Math.sin(y / 17 + 1)), deep: 0.4, mid: 1.6 },
  { at: [[99.6, -43], [102.2, -36.4], [106.4, -30.6], [111, -27.4], [115.4, -26.2]], deep: 0.85, mid: 0.2 },
  { at: [[103.6, -31.5], [108.4, -25.2], [111.5, -19], [112.3, -12], [112.6, -4], [114.2, 5]], deep: 0.7, mid: 0.3 }
]
const GAUGE = 0.74

export function doroga (land, year, look, image) {
  const Y = YEARS[year]; if (!Y) return null; const r = rng(873); const g = () => { let s = 0; for (let i = 0; i < 4; i++) s += r(); return (s - 2) * 0.87 }
  const w = image.width; const o = document.createElement('canvas'); o.width = o.height = w; const q = o.getContext('2d', { willReadFrequently: true }); q.drawImage(image, 0, 0); const k = w / 2 / land.half; const [ox, oy] = [Math.floor((BOX[0] - land.cx + land.half) * k), Math.floor((BOX[1] - land.cy + land.half) * k)]; const [cw, ch] = [Math.ceil((BOX[2] - BOX[0]) * k), Math.ceil((BOX[3] - BOX[1]) * k)]; const px = q.getImageData(ox, oy, cw, ch).data
  const L = [...Array(256).keys()].map(i => { const c = i / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92 }); const E = look.earth
  // цвет земли в этом месте, тот же счёт, что tune в land.js. Рыжины меньше, чем на карте: пыль светлее и серее, сырое темнее и холоднее
  const soil = (x, y) => { const i = Math.min(cw - 1, Math.max(0, Math.floor((x - BOX[0]) * k))); const j = Math.min(ch - 1, Math.max(0, Math.floor((y - BOX[1]) * k))); const p = (j * cw + i) * 4; const c = [L[px[p]], L[px[p + 1]], L[px[p + 2]]]; const m = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1; return c.map((v, n) => (m + (v - m) * look.rich * 0.82) * E[n]) }
  const DRY = Y.snow ? [1.13, 1.12, 1.09] : [1.18, 1.17, 1.14]; const WET = Y.snow ? [0.70, 0.71, 0.75] : [0.50, 0.47, 0.50]; const tint = (c, a, f) => c.map((v, i) => v * (1 + (a[i] - 1) * f))
  const pools = POOLS.slice(0, Y.wet).map(([x, y, a, b]) => { const t = Math.atan2(1, 0.307885 - 2 * 9.789e-5 * y); return { x, y, a, b, c: Math.cos(t), s: Math.sin(t) } })
  const pool = (x, y) => { let d = 9; for (const p of pools) { const u = (x - p.x) * p.c + (y - p.y) * p.s; const v = -(x - p.x) * p.s + (y - p.y) * p.c; d = Math.min(d, Math.hypot(u / p.a, v / p.b)) } return d }

  // ---- трава: старая колея и полоска между колёсами зарастают, по краям дороги клочья
  const tracks = TRACKS.map(t => ({ ...t, line: curve(t.at, 0.34) })); const cell = land.half / 512; const grow = (x, y, much, tall) => { const i = Math.floor((x - land.cx + land.half) / cell); const j = Math.floor((y - land.cy + land.half) / cell); const n = (j * 1024 + i) * 4; if (Math.round(land.cn[n + 1] / 16) || land.cn[n] > much) return; land.cn[n] = much; land.cn[n + 2] = tall }
  if (!Y.snow) for (const t of Y.swept ? [tracks[2]] : tracks) for (const [x, y, , s] of t.line) { const f = fbm(x * 0.35 + 40, y * 0.35); if (f > 1 - 0.52 * t.mid * (0.5 + Y.grass) - 0.1 && pool(x, y) > 1.6) grow(x, y, 70 + 90 * f, 14 + 20 * f) }
  const bare = (x, y) => land.cover(x, -y)[0] < 0.2

  // ---- мазки
  const d = new Dabs(); const at = V(0, 0, 0); const put = (x, y, a, up, side, len, wid, c, ao = 0.95) => { // side: насколько мазок повёрнут набок, влево по ходу плюс
    const h = land.height(x, -y); const e = 0.3; const hx = (land.height(x + e, -y) - land.height(x - e, -y)) / (2 * e); const hy = (land.height(x, -y - e) - land.height(x, -y + e)) / (2 * e); const ca = Math.cos(a); const sa = Math.sin(a); const nx = -hx - sa * side; const ny = -hy + ca * side; const l = 1 / Math.hypot(nx, ny, 1)
    d.add(x, h + LIFT + up, -y, ca, hx * ca + hy * sa, -sa, nx * l, l, -ny * l, len, wid, c, r(), ao)
  }
  // пятна: где подсохло, там светлая пыль, в низинах темнее. Мазки крупные, лежат вдоль дороги
  const near = (x, y) => Math.exp(-((x - MID[0]) ** 2 + (y - MID[1]) ** 2) / 900)
  if (!Y.swept) for (let i = 0; i < 11000; i++) {
    const x = BOX[0] + r() * (BOX[2] - BOX[0]); const y = BOX[1] + r() * (BOX[3] - BOX[1]); if (r() > 0.25 + near(x, y) || !bare(x, y)) continue; const f = fbm(x * 0.17 + 3, y * 0.11 + 8); const wet = Math.max(0, Math.min(1, (0.56 - f) * 6)) * (0.35 + 0.65 * Y.damp); const dry = Math.max(0, Math.min(1, (f - 0.50) * 6)); if (wet + dry < 0.25 && r() < 0.6) continue
    const a = Math.atan2(1, 0.3079 - 1.958e-4 * y) + g() * 0.42; const big = 0.5 + 0.9 * r(); put(x, y, a, 0.002 * r(), g() * 0.12, 0.46 * big, 0.085 * big, tint(tint(soil(x, y), WET, wet * 0.8), DRY, dry).map(v => v * (0.90 + 0.22 * r())))
  }
  // колеи: тёмное дно, стенка в тени, отвал со светлым гребнем
  if (!Y.swept) for (const t of tracks) for (const s of [-1, 1]) for (const [x0, y0, a, m] of t.line) {
    const wave = 0.05 * Math.sin(m * 1.7 + s) + 0.07 * (noise(m * 0.5, s + 5) - 0.5); const nx = -Math.sin(a); const ny = Math.cos(a); const X = v => [x0 + nx * v, y0 + ny * v]; const c0 = s * GAUGE + wave; const [x, y] = X(c0); const fade = Math.min(1, m / 4, (t.line.at(-1)[3] - m) / 4); const deep = t.deep * (0.55 + 0.75 * noise(m * 0.16 + 9 * s, t.deep * 31)) * fade; if (deep < 0.2 || !bare(x, y) || pool(x, y) < 1.02) continue
    const c = soil(x, y); const wet = 0.55 + 0.45 * Y.damp
    for (let j = 0; j < 2; j++) put(x + g() * 0.03, y + g() * 0.03, a + g() * 0.07, 0.004, 0, 0.30 + 0.14 * r(), 0.052 + 0.030 * deep, tint(c, WET, Math.min(1, deep * wet * 1.05)).map(v => v * (0.82 + 0.25 * r())), 0.8)
    for (const e of [-1, 1]) {
      const [u, v] = X(c0 + e * (0.105 + 0.02 * r())); put(u, v, a + g() * 0.08, 0.010, -e * 0.5, 0.22 + 0.12 * r(), 0.024, tint(c, WET, deep * 0.45), 0.9); if (r() < 0.25 + 0.6 * deep) { const [p, z] = X(c0 + e * (0.17 + 0.03 * r())); put(p, z, a + g() * 0.12, 0.022, e * 0.35, 0.18 + 0.16 * r(), 0.030 + 0.018 * r(), tint(c, DRY, 0.3 + 0.9 * r())) }
      for (let j = r() < deep * 0.8 ? 1 + (r() < 0.5) : 0; j > 0; j--) { const [p, z] = X(c0 + e * (0.18 + 0.16 * r())); const b = 0.022 + 0.030 * r() * r(); put(p + g() * 0.1, z + g() * 0.1, r() * 6.3, 0.012 + b * 0.5, g() * 0.9, b * 1.5, b, tint(c, r() < 0.4 ? WET : DRY, 0.8)) }      // комья из-под колёс
    }
  }
  // следы копыт между колеями: тёмная лунка и светлый край
  if (!Y.swept) for (const t of tracks) for (const [x0, y0, a] of t.line) for (let j = 0; j < 5; j++) { if (r() > t.deep * 0.85) continue; const v = g() * 0.42; const x = x0 - Math.sin(a) * v + g() * 0.15; const y = y0 + Math.cos(a) * v + g() * 0.15; if (!bare(x, y) || pool(x, y) < 1.05) continue; const c = soil(x, y); const z = a + g() * 0.5; const b = 0.055 + 0.02 * r(); put(x, y, z, 0.006, 0, b * 1.25, b, tint(c, WET, 0.62 + 0.3 * Y.damp), 0.8); put(x + Math.cos(z) * b * 1.2, y + Math.sin(z) * b * 1.2, z + 1.57, 0.012, 0.5, b, 0.020, tint(c, DRY, 1.4)) }
  // истоптано у коновязи, крыльца и ворот: следы вразнобой, солома и сено
  for (const [cx, cy, rad, n, hay] of [[113.6, -15.4, 3.2, 420, 260], [112.6, -22.4, 2.6, 260, 120], [113.2, -26.4, 2.4, 160, 300], [114.6, -8, 3, 120, 90], [104, -27, 9, 160, 170]].slice(0, Y.swept ? 4 : 5)) {
    for (let i = 0; i < n; i++) { const x = cx + g() * rad; const y = cy + g() * rad; if (pool(x, y) < 1.05) continue; const c = soil(x, y); const z = r() * 6.3; const b = 0.05 + 0.03 * r(); put(x, y, z, 0.006, 0, b * 1.3, b, tint(c, WET, 0.55 + 0.35 * Y.damp), 0.8); if (r() < 0.6) put(x + Math.cos(z) * b, y + Math.sin(z) * b, z + 1.57, 0.012, 0.5, b, 0.020, tint(c, DRY, 1.3)) }
    for (let i = 0; i < hay; i++) { const x = cx + g() * rad * 1.1; const y = cy + g() * rad * 1.1; if (pool(x, y) < 1) continue; put(x, y, r() * 6.3, 0.016 + 0.01 * r(), g() * 0.3, 0.09 + 0.12 * r(), 0.009 + 0.005 * r(), HAY[Math.floor(r() * 4)]) }
  }
  // камешки и щепки: светлый бок и тень под ним
  for (let i = 0; i < 1500; i++) { const x = BOX[0] + r() * (BOX[2] - BOX[0]); const y = BOX[1] + r() * (BOX[3] - BOX[1]); if (r() > 0.1 + near(x, y) || !bare(x, y) || pool(x, y) < 1.05) continue; const b = 0.022 + 0.045 * r() ** 3; const a = r() * 6.3; put(x + 0.02, y - 0.02, a, 0.004, 0, b * 1.9, b * 1.2, tint(soil(x, y), WET, 0.9), 0.7); put(x, y, a, 0.012 + b * 0.6, g() * 0.5, b * 1.3, b, (Y.snow ? LUMP : STONE)[Math.floor(r() * 4)]) }
  // мокрая кромка луж
  for (const p of pools) for (let i = 0; i < 150; i++) { const t = r() * 6.283; const m = 1.0 + 0.34 * r() ** 1.5; const u = Math.cos(t) * p.a * m; const v = Math.sin(t) * p.b * (m + 0.12); const x = p.x + u * p.c - v * p.s; const y = p.y + u * p.s + v * p.c; const dir = Math.atan2(Math.cos(t) * p.b, -Math.sin(t) * p.a); put(x, y, dir + Math.atan2(p.s, p.c) + g() * 0.2, 0.004 + 0.004 * r(), 0, 0.16 + 0.14 * r(), 0.045 + 0.03 * r(), tint(soil(x, y), WET, 1.25 - 0.5 * (m - 1) / 0.34).map(v => v * (0.85 + 0.3 * r())), 0.85) }

  // ---- лужи: в воде небо, а если луч упёрся в двор, то его стена и крыша
  const water = []; const glass = []; if (pools.length) {
    const pos = []; const uv = []; const ix = []; for (const p of pools) { const h = land.height(p.x, -p.y) + LIFT + 0.004; const n = pos.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const a = u * p.a * 1.25; const b = v * p.b * 1.25; pos.push(p.x + a * p.c - b * p.s, h, -(p.y + a * p.s + b * p.c)); uv.push(u * 1.25, v * 1.25, p.a / p.b, p.x) } ix.push(n, n + 1, n + 2, n, n + 2, n + 3) }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); G.setAttribute('aQ', new T.BufferAttribute(new Float32Array(uv), 4)); G.setIndex(ix); G.computeBoundingSphere(); const a = INN.deg * Math.PI / 180; const u = { uInn: { value: new T.Vector4(INN.at[0], INN.at[1], Math.cos(a), Math.sin(a)) }, uFloor: { value: land.height(INN.at[0], -INN.at[1]) }, uBig: { value: year >= 1843 ? 1 : 0 } }
    const m = still(G, mat(POOL_V, POOL_F, { uniforms: u, alphaToCoverage: true }), 27); m.frustumCulled = true; water.push(m)
  }
  const list = d.tiles(setMat(0, 0.1, Y.swept ? RAIN : null), 26, (a, b) => Math.floor(a / 16) + ',' + Math.floor(b / 16)); return { list: [...list, ...water], count: d.p.length / 4 }
}
// карта красит эту землю в ровный рыжий, а просёлок серо-бурый: по дороге ложатся большие мягкие пятна, пятна сырости и подсохшей пыли. Вид записей как у следов в land.soil
export const dust = year => { const Y = YEARS[year]; if (!Y || Y.snow) return []; const r = rng(31); const out = []; for (let y = -84; y <= (Y.swept ? 114 : 24); y += 9) out.push([roadX(y) + 1.5, y, 9, 8, 1.35, 0.62, '112,101,85']); out.push([113, -20, 6, 11, -0.1, 0.5, '112,101,85'])
  for (let i = 0; i < (Y.swept ? 130 : 70); i++) { const y = -78 + (Y.swept ? 186 : 96) * r(); const damp = r() < 0.3 + 0.4 * Y.damp; out.push([roadX(y) + (r() - 0.45) * 17, y, 1.2 + 2.2 * r(), 0.5 + 0.8 * r(), 1.32 + (r() - 0.5) * 0.4, 0.3 + 0.25 * r(), damp ? '84,72,60' : '150,136,112']) } return out }
// комья снега с полозьев и навоз, он на снегу виден первым
const LUMP = ['#c3cad6', '#aab4c6', '#6b5a48', '#d3d8e0'].map(lin); const RAIN = { k: '(1. - .42 * uParad.y)', head: 'uniform vec4 uParad;', uniforms: { uParad: PARAD.uParad } }
const HAY = ['#b79c5e', '#c9b06f', '#a58a50', '#d3bd80'].map(lin); const STONE = ['#8f8a80', '#a39c8f', '#7d786f', '#b1a897'].map(lin)

const POOL_V = 'in vec3 position; in vec4 aQ; out vec3 vP; out vec4 vQ; void main() { vP = position; vQ = aQ; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
const POOL_F = /* glsl */`in vec3 vP; in vec4 vQ; out vec4 o; uniform vec4 uInn; uniform float uFloor, uBig;
vec2 slab(vec3 a, vec3 b, vec3 lo, vec3 hi) { vec3 p = (lo - a) / b, q = (hi - a) / b, m = min(p, q), M = max(p, q); return vec2(max(max(m.x, m.y), m.z), min(min(M.x, M.y), M.z)); }
void main() {
  float e = vn(vec2(vQ.x * vQ.z, vQ.y) * 1.7 + vQ.w) * .5 + vn(vec2(vQ.x * vQ.z, vQ.y) * 4.3 + vQ.w) * .2, r = length(vQ.xy) + (e - .35) * .62; float px = max(fwidth(r), .001); if (r > 1. + px) discard;
  vec3 E = normalize(vP - uEye); vec2 w = vP.xz * 3. + uTime * vec2(.10, .07); vec3 n = normalize(vec3((vn(w) - .5) * .035, 1., (vn(w + 31.) - .5) * .035)), R = reflect(E, n); R.y = max(abs(R.y), .004); vec3 c = dome(R);
  // двор в воде: стена и крыша двумя коробками. Своя система: x от двора к дороге, y вверх, z вдоль дома
  vec2 d = vec2(vP.x, -vP.z) - uInn.xy, D = vec2(R.x, -R.z); vec3 a = vec3(dot(d, uInn.zw), vP.y - uFloor, dot(d, vec2(-uInn.w, uInn.z))), b = vec3(dot(D, uInn.zw), R.y, dot(D, vec2(-uInn.w, uInn.z)));
  vec2 h = slab(a, b, vec3(-3.3, 0., -8.5), vec3(3.3, 3.6, 8.5)), t = slab(a, b, vec3(-2.6, 3.6, -9.), vec3(2.6, 6.2, 9.)), s = slab(a, b, vec3(0., 3.6, -2.4), vec3(4., 6.6, 1.6)); vec3 N = vec3(uInn.z, 0., -uInn.w);
  if (uBig > .5) { if (t.x < t.y && t.x > 0.) { vec3 H = vP + R * t.x; c = paint(vec3(.20, .085, .055), normalize(N + vec3(0., 1., 0.)), sunAt(H + N * .4) * cloud(H.xz), .9, vec2(.5), H); } if (h.x < h.y && h.x > 0.) { vec3 H = vP + R * h.x; float z = a.z + b.z * h.x, y = a.y + b.y * h.x; vec3 k = vec3(.60, .55, .46); if (abs(z - 5.3) < 1.6 && y < 2.8) k = vec3(.05, .04, .035); else if (y > 1.2 && y < 2.6 && abs(fract((z + 7.35) / 1.9 + .5) - .5) < .25 && z < -3.) k = vec3(.10, .13, .15); c = paint(k, N, sunAt(H + N * .4) * cloud(H.xz), .9, vec2(.5), H); } if (s.x < s.y && s.x > 0.) { vec3 H = vP + R * s.x; c = paint(vec3(.34, .24, .11), N, sunAt(H + N * .4) * cloud(H.xz), .9, vec2(.5), H); } }
  vec3 k = daub(vP.xz * 1.3, distance(vP, uEye)); float f = mix(.62, .97, pow(1. - sat(-E.y), 3.)); vec3 mud = paint(vec3(.085, .066, .052), vec3(0., 1., 0.), sunAt(vP + vec3(0., .3, 0.)), .9, k.rb, vP); c = mix(mud, c * (.90 + .14 * k.g), f * smoothstep(1., .82, r + (k.r - .5) * .10)); o = vec4(c, sat((1. - r) / px + .5)); }`

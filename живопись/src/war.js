// НЕЗАКОНЧЕННАЯ заготовка: октябрь 1942 года, каратели жгут деревню. К странице не подключена и ни разу не запускалась.
// Остановлена по слову Андрея 22 декабря 2026. Чтобы продолжить: флаг года в core.js, свет, небо и цвета земли в painting.js, данные из prep/war.py.
import { T, V, Dabs, QUAD, PLANT, SOLID, bin, buildings, clamp, geoOf, lin, many, mat, noise, place, rng, still, straws } from './core.js'

// что стало с двором: late рухнул, остались печь и угли; fire горит целиком; early только занялся
const FATE = { '0,0': 'late', '24,10': 'late', '17,45': 'late', '-1,29': 'fire', '22,27': 'fire', '-9,47': 'fire', '10,63': 'fire', '-19,66': 'early', '5,84': 'early', '24,70': 'early' }
const HOT = [3.6, 1.16, .24]; const wind = V(.80, 0, -.28)
// цвет пламени: от тёмно-красных языков к светлой сердцевине
const RAMP = [[0, .30, .035, .02], [.28, 1.35, .20, .03], [.55, 3.1, .85, .09], [.8, 4.2, 2.0, .34], [1, 4.6, 3.4, 1.3]]
const fireColor = h => { h = clamp(h); let i = 0; while (i < RAMP.length - 2 && h > RAMP[i + 1][0]) i++; const [a, b] = [RAMP[i], RAMP[i + 1]]; const t = (h - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * t) }

export async function war (D, scene, kit) {
  const { DAB_V, DAB_F, PLANT_V, SOLID_V, SOLID_F, S, lay } = kit; const pk = await bin('war.bin'); const rnd = rng(42); const yards = []; const homes = D.rows.filter(r => /^izba/.test(r.m)); const key = r => `${Math.round(r.x)},${Math.round(r.y)}`
  for (const r of homes) yards.push({ r, fate: FATE[key(r)] || 'fire', w: 5.2, d: 2.6, h0: 3.1, h1: 6.8 })
  for (const r of D.rows) if (/^barn/.test(r.m)) { const h = homes.reduce((a, b) => Math.hypot(a.x - r.x, a.y - r.y) < Math.hypot(b.x - r.x, b.y - r.y) ? a : b); const f = FATE[key(h)] || 'fire'; yards.push({ r, barn: true, fate: r.m === 'barn' ? 'late' : f === 'early' ? 'whole' : f, w: 3.4, d: 2.3, h0: 2.2, h1: 5.2 }) }
  const mill = D.rows.find(r => r.m === 'mill' && r.x > -70); yards.push({ r: mill, fate: 'mill', w: 2.2, d: 2.2, h0: 5, h1: 9.5 })
  // откуда светит: положение и сила
  const lights = yards.filter(y => !y.barn || y.fate === 'fire' || y.r.m === 'barn').map(y => new T.Vector4(y.r.x + 1, y.r.z + { late: 1.1, fire: 6.5, early: 6.5, mill: 9 }[y.fate], -y.r.y, ({ late: .5, fire: 2.3, early: 1.1, mill: 1.2 }[y.fate]) * (y.barn ? .5 : 1))).sort((a, b) => b.w - a.w).slice(0, 14); while (lights.length < 14) lights.push(new T.Vector4(0, -900, 0, 0)); S.uFire.value = lights
  const burnt = (x, z) => { let s = 0; for (const y of yards) if (y.fate !== 'whole') s = Math.max(s, clamp((11 - Math.hypot(x - y.r.x, -z - y.r.y) - 5 * (noise(x * .45, z * .45) - .5)) / 6)); return s }

  // дома: одни ещё стоят в огне, от других печь и головешки
  const only = f => ({ ...D, rows: yards.filter(y => f(y)).map(y => y.r) }); const put = (d, m) => { for (const b of buildings(d, 1)) { const o = many(b.geo, m, b.Ms); o.name = b.name; scene.add(o) } }
  put(only(y => y.fate === 'fire' || y.fate === 'mill'), mat(SOLID_V, SOLID_F, { uniforms: { ...S, uChar: { value: 1 } } })); put(only(y => y.fate === 'early'), mat(SOLID_V, SOLID_F, { uniforms: { ...S, uChar: { value: .45 } } })); put(only(y => y.fate === 'whole'), mat(SOLID_V, SOLID_F, { uniforms: { ...S, uChar: { value: 0 } } }))
  const raw = n => { const g = new T.BufferGeometry(); g.setAttribute('position', pk.at(n + '.p')); for (const [a, k] of PLANT) g.setAttribute(a, pk.at(n + '.' + k, true)); return g }; const plain = mat(PLANT_V, SOLID_F, { uniforms: { ...S, uChar: { value: 0 } } }); const off = new T.Matrix4().makeTranslation(-1.9, .1, -.4)
  const late = yards.filter(y => y.fate === 'late'); const main = late.filter(y => !y.barn); scene.add(many(raw('stove'), plain, main.map(y => place(y.r).multiply(off))), many(raw('crib'), plain, main.map(y => place(y.r))), many(raw('heap'), plain, late.filter(y => y.barn).map(y => place(y.r))))

  const fire = new Dabs(); const smoke = new Dabs(); const wisp = new Dabs(); const halo = new Dabs(); const R = V(.91, 0, -.42); const p = V(0, 0, 0)
  // язык пламени: мазки вдоль одной изогнутой оси, светлая сердцевина ближе к зрителю
  const tongue = (o, H, w, n, heat = 1) => { const ph = rnd() * 6; for (let i = 0; i < n; i++) { const s = rnd() ** 1.25; const q = (rnd() * 2 - 1); const half = w * (1 - s) ** .7; const sway = Math.sin(ph + s * 4.2) * .22 * H * s + .30 * H * s * s; const h = heat * ((1 - s) * .72 + (1 - Math.abs(q)) * .42 + (rnd() - .5) * .22); const dx = .30 + Math.cos(ph + s * 4.2) * .5 * s - q * .45; fire.add(o.x + R.x * (q * half + sway), o.y + H * s, o.z + R.z * (q * half + sway), dx * R.x, 1, dx * R.z, 0, .2, 1, (.24 + .20 * rnd()) * Math.sqrt(H) * .8, (.075 + .055 * rnd()) * Math.sqrt(H) * .9, fireColor(h), rnd(), (1 - Math.abs(q)) * .5 + h * .4) } }
  // клуб за клубом: снизу дым подсвечен огнём, сверху на него ложится холодный свет неба
  const plume = (o, R0, H, tone, glow, thick = 1) => { const N = 15; for (let i = 0; i < N; i++) { const t = i / (N - 1); const h = H * t ** .9; const lean = H * .62 * t ** 1.5; const r = R0 * (.7 + 2.5 * t) * (.8 + .45 * rnd()); const c0 = V(o.x + wind.x * lean + (rnd() - .5) * r * .9, o.y + h, o.z + wind.z * lean + (rnd() - .5) * r * .9)
    for (let k = 0, n = (34 + 40 * t) * thick; k < n; k++) { const u = rnd() * 2 - 1; const a = rnd() * 6.2832; const q = Math.sqrt(1 - u * u); const nx = q * Math.cos(a); const nz = q * Math.sin(a); const sx = nx * R.x + nz * R.z; const cold = clamp(.5 + .42 * u - .36 * sx + .3 * (rnd() - .5)); const hot = glow * Math.exp(-t * 5.2) * clamp(.62 - .75 * u + .4 * (rnd() - .5)); const c = tone.map((v, j) => v * (.30 + 1.5 * cold * cold) * (.55 + .75 * t) + HOT[j] * .42 * hot); smoke.add(c0.x + nx * r, c0.y + u * r * .82, c0.z + nz * r, -u * R.x, sx, -u * R.z, nx, u, nz, r * (.30 + .24 * rnd()), r * (.11 + .08 * rnd()), c, rnd(), 0) } } }
  const roof = (y, u, v) => y.h0 + (y.h1 - y.h0) * Math.min(1 - Math.abs(v), clamp((1 - Math.abs(u)) * 2.2)); const at = (M, x, h, z) => p.set(x, h, z).applyMatrix4(M).clone()
  for (const y of yards) {
    const M = place(y.r); const k = y.barn ? .7 : 1
    if (y.fate === 'fire') { for (let i = 0; i < 26 * k; i++) { const u = (rnd() * 2 - 1) * .95; const v = (rnd() * 2 - 1) * .9; tongue(at(M, u * y.w, roof(y, u, v) - .5, v * y.d), (2.4 + 3.4 * rnd()) * k, .55 + .55 * rnd(), 34) } for (let i = 0; i < 12 * k; i++) { const s = rnd() * 2 - 1; const e = rnd() > .5; tongue(at(M, e ? s * y.w : y.w * 1.04, 1.5 + rnd(), e ? y.d * 1.12 : s * y.d), 1.5 + 1.2 * rnd(), .30, 16, .92) } plume(at(M, 0, y.h1 + .8, 0), 2.3 * k, y.barn ? 20 : 33, [.105, .092, .105], 1.15); halo.add(...at(M, 0, 6, 0), 15 * k, 0, 1, 0, 0, 0, 0, 0, 0, [.40, .125, .025], 0) }
    if (y.fate === 'early') { for (let i = 0; i < 12; i++) { const u = .25 + .7 * rnd(); const v = (rnd() * 2 - 1) * .8; tongue(at(M, u * y.w, roof(y, u, v) - .3, v * y.d), 1.6 + 2.2 * rnd(), .5 + .4 * rnd(), 28) } plume(at(M, 2, y.h1, 0), 1.9, 27, [.30, .27, .27], .9); halo.add(...at(M, 2, 6, 0), 10, 0, 1, 0, 0, 0, 0, 0, 0, [.26, .08, .018], 0) }
    if (y.fate === 'mill') { for (let i = 0; i < 16; i++) tongue(at(M, (rnd() * 2 - 1) * 2, 3 + 6.5 * rnd(), (rnd() * 2 - 1) * 2), 2.2 + 2.8 * rnd(), .6, 26); plume(at(M, 0, 10, 0), 2.1, 26, [.12, .105, .115], 1); halo.add(...at(M, 0, 8, 0), 14, 0, 1, 0, 0, 0, 0, 0, 0, [.34, .10, .02], 0) }
    if (y.fate === 'late') { // угли по брёвнам, низкие язычки, жидкий дым
      for (let i = 0; i < 240 * k; i++) { const e = rnd(); const x = e < .55 ? (rnd() * 2 - 1) * y.w * 1.08 : (rnd() > .5 ? 1 : -1) * y.w * 1.1; const z = e < .55 ? (rnd() * 2 - 1) * y.d * 1.05 : (rnd() * 2 - 1) * y.d; const o = at(M, x, .10 + .45 * rnd() ** 2, z); fire.add(o.x, o.y, o.z, rnd() - .5, .12 * rnd(), rnd() - .5, 0, 1, 0, .14 + .22 * rnd(), .035 + .03 * rnd(), fireColor(.18 + .55 * rnd() ** 1.6), rnd(), .12) }
      for (let i = 0; i < 9 * k; i++) tongue(at(M, (rnd() * 2 - 1) * y.w, .15, (rnd() * 2 - 1) * y.d), .5 + 1.1 * rnd() ** 2, .22, 11, .95); halo.add(...at(M, 0, 1, 0), 7 * k, 0, 1, 0, 0, 0, 0, 0, 0, [.17, .05, .01], 0)
      for (let j = 0; j < 4 * k; j++) { const o = at(M, (rnd() * 2 - 1) * 4, .6, (rnd() * 2 - 1) * 2); const H = 7 + 6 * rnd(); for (let i = 0; i < 16; i++) { const t = i / 15; wisp.add(o.x + wind.x * H * .7 * t ** 1.5 + (rnd() - .5) * (.3 + t), o.y + H * t, o.z + wind.z * H * .7 * t ** 1.5, .3 + .9 * t, 1 - .35 * t, -.2, 0, .4, .9, .7 + 1.3 * t, .22 + .60 * t, [.40, .37, .40], rnd(), 0) } } }
  }
  for (let i = 0; i < 420; i++) { const y = yards[Math.floor(rnd() * yards.length)]; if (y.fate !== 'fire') continue; const t = rnd(); const H = 16 * t; fire.add(y.r.x + (rnd() - .5) * 8 + H * .75 * rnd() * 1.3, y.r.z + 7 + H * .8, -y.r.y + (rnd() - .5) * 6 + 2, .8, .7 * rnd(), -.2, 0, 1, 0, .16 + .14 * rnd(), .045, fireColor(.35 + .4 * rnd()), rnd(), 1.5) }   // искры по ветру

  const SELF = DAB_V + 'in vec4 iP, iD, iN, iC; uniform float uHaze; void main() { vec3 A = iP.xyz, X = normalize(iD.xyz), N = normalize(iN.xyz), r = h13(iP.w * 531.7 + A.x); vec3 c = iC.rgb * (.86 + .28 * r.x); vC = toS(curve(mix(c, haze(c, A), uHaze))); put(A, X, N, iD.w, iN.w, .95, iC.a, r.z, vec3(0.)); }'
  scene.add(smoke.mesh(mat(SELF, DAB_F, { ...lay, shadow: false, uniforms: { ...S, uHaze: { value: .8 } } }), 46), fire.mesh(mat(SELF, DAB_F, { ...lay, shadow: false, uniforms: { ...S, uHaze: { value: .12 } } }), 47), wisp.mesh(mat(SELF, DAB_F.replace('smoothstep(.22, .62, b.r)', 'smoothstep(.22, .9, b.r) * .20'), { shadow: false, transparent: true, depthWrite: false, uniforms: { ...S, uHaze: { value: .5 } } }), 92))
  scene.add(halo.mesh(mat('in vec3 position; in vec4 iP, iD, iC; out vec2 q; flat out vec3 vC; void main() { vec3 E = normalize(uEye - iP.xyz), X = normalize(cross(vec3(0., 1., 0.), E)), Y = cross(E, X); q = position.xy; vC = iC.rgb; gl_Position = projectionMatrix * viewMatrix * vec4(iP.xyz + E * 3. + (X * position.x + Y * position.y) * iP.w, 1.); }', 'in vec2 q; flat in vec3 vC; out vec4 o; void main() { float a = pow(sat(1. - length(q)), 2.); o = vec4(vC * a, 1.); }', { shadow: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), 95))
  return { burnt, keepStraw: r => yards.some(y => y.r === r && (y.fate === 'early' || y.fate === 'whole')) }
}

// что убрать со двора: люди, гуси, огород, стог, телега, бельё, ульи; от плетня осталась половина
export const gone = r => /^(suslon|izba\d?|barn\d?|stack|cart|load|line|hive|pot|cross)$/.test(r.m) || (r.m === 'fence' && noise(r.x * 1.7 + 3, r.y * 1.7) > .47)
// церковь без крестов с 1930 года
export function noCross (geo) { const p = geo.attributes.position; const i = geo.index.array; const keep = []; for (let k = 0; k < i.length; k += 3) { const y = Math.min(p.getY(i[k]), p.getY(i[k + 1]), p.getY(i[k + 2])); if (y < (p.getX(i[k]) < -8 ? 23.5 : 19.15)) keep.push(i[k], i[k + 1], i[k + 2]) } geo.setIndex(new T.BufferAttribute(new Uint32Array(keep), 1)); return geo }
// голое дерево: ствол и сучья, вместо листвы тёмные прутья и редкий ржавый лист
export const bare = (D, r) => geoOf(D.plants, r.m + '.w' + (Math.hypot(r.x - 2, r.y - 2) < 45 ? 0 : 1), SOLID)

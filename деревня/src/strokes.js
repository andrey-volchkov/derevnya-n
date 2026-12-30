// Мазки, из которых сложена деревня: трава и пашня, листва, солома, небо, вода, дым.
import { T, U, V, DAB_V, DAB_F, LAY, TIP, clamp, col, data, depth, mat, quads, rng, span, still, table } from './core.js'
import { LAND } from './land.js'
import { DAB_SOIL, PARAD, SOIL_HEAD } from './pobelka.js'

const PCG = 'uvec3 rnd3(inout uvec3 s) { s = pcg(s); return s; } vec3 f3(uvec3 v) { return vec3(v) / 4294967295.; }'
const CORNER = 'vec2 corner = dabCorner(); '

// ---------------------------------------------------------------- земля: мазки травы и пашни расставляет видеокарта, плитками вокруг зрителя
// Кольца вокруг зрителя: сторона плитки в метрах, мазков на метр, крупность мазка, где кольцо начинается и где кончается.
// smooth: крупный мазок, он остался у страницы жителей (../персонажи). beauty: вид деревни. Он отличается тем, что мазки мельче и их гуще, а у самых ног есть ещё одно, самое мелкое кольцо.
const RINGS = {
  smooth: [[8, 35, 0.66, 0, 34], [16, 12, 0.96, 34, 66], [32, 4.2, 1.45, 66, 120], [64, 0.95, 2.8, 120, 215], [128, 0.21, 5.3, 215, 440], null],
  beauty: [[8, 62, 0.45, 13, 34], [16, 26, 0.64, 34, 66], [32, 6.4, 1.17, 66, 120], [64, 1.35, 2.35, 120, 215], [128, 0.28, 4.6, 215, 440], [4, 130, 0.33, 0, 13]]
}
const WAVES = {
  smooth: [[8, 13, 0.8, 0, 34], [16, 5.1, 1.2, 34, 66], [32, 1.5, 2.1, 66, 120], [64, 0.42, 4, 120, 260]],
  beauty: [[8, 30, 0.53, 0, 34], [16, 12, 0.79, 34, 66], [32, 3.5, 1.38, 66, 120], [64, 0.97, 2.6, 120, 260]]
}
const MOST = 96
const PICK = /* glsl */`uniform vec2 uTile[${MOST}]; uniform vec4 uRing; uniform float uSide; ${PCG}
// где мазок и как далеко; кольца переходят друг в друга постепенно, мазок вырастает и тает, а не выскакивает
float spot(out vec2 w, out uvec3 s) { ivec2 c = ivec2(uTile[gl_InstanceID]); s = uvec3(uint(dabId()), uint(c.x + 4096), uint(c.y + 4096) + uint(uRing.w) * 65536u); vec3 r = f3(rnd3(s)); w = (vec2(c) + r.xy) * uSide; return r.z; }
float ring(float d, float e) { float k = 1. + .3 * (e - .5), a = uRing.y * k, b = uRing.z * k; return (a > 0. ? smoothstep(a * .95, a * 1.03, d) : 1.) * (1. - smoothstep(b * .95, b * 1.03, d)); }
`
const GRASS_V = LAND + DAB_V + PICK + '\n#ifdef PARAD\n' + SOIL_HEAD + '#endif\n' + /* glsl */`uniform vec3 uGrass[6], uReed[2], uBloom[3]; uniform vec4 uCropA[11], uCropB[11]; uniform float uTall, uFlower, uBury;
void main() {
  ${CORNER}vec2 w; uvec3 s; float e = spot(w, s); vec4 H = relief(w); vec3 A = vec3(w.x, H.x, w.y); float d = distance(A, uEye), g = ring(d, e); vec4 cv = cover(w); if (uBury > 0.) cv.r *= mix(1., .18 + .5 * smoothstep(.56, .74, vn(w * .5)), uBury); int kind = int(cv.g * 255. / 16. + .5); if (g < .02 || (kind == 10 && H.x < uWater)) { none(); return; }
  vec3 q = f3(rnd3(s)), p = f3(rnd3(s)), N = slope(H), G = N, X, c; float S = uRing.x, len, wid, ao, face = 0., root = 0., far = smoothstep(50., 130., d); bool up = false; float sml = vn(w * .45), big = vn(w * .06 + 5.) * .62 + vn(w * .13 + 9.) * .38;
  bool mead = (kind == 4 || kind == 7) && S > 1. && S < 2.5;
  if (mead || (kind == 0 && cv.r > .14 + .6 * q.x)) {
    // трава. Издали она ниже и ровнее цветом, чтобы крыши, плетни и грядки в ней не тонули
    up = true; float f = clamp(big * 2.6 - .5, 0., 1.99); int i = int(f); c = mix(uGrass[i], uGrass[i + 1], sat(sml * 1.4 - .2)); if (q.y > .86) c = mix(uGrass[4], c, far * .85); else if (q.y < .16) c = mix(uGrass[5], c, far * .5); if (mead) c = mix(uCropA[kind].rgb, uCropB[kind].rgb, sat(q.y * q.y * .8 + .45 * (big - .4)));
    float tl = S < 1.1 ? max(S * 1.15, .5) : min(S * 1.15, 1.25), h = (.26 + .30 * cv.b + .26 * sml) * tl * uTall * (.45 + .55 * smoothstep(.15, .7, cv.r)), ln = .25 + 1.25 * vn(w * .10 + 9.); X = vec3(.75 * ln + .7 * (p.x - .5), 1. - .45 * far, .40 * ln + .5 * (p.y - .5)); wid = (.045 + .055 * q.y * q.y + .03 * q.x) * S; ao = .50 + .50 * sml; float sh = H.x - uWater;
    if (sh < .75 && sh > -.2 && S < 4. && vn(w * .17 + 3.) > .46 && p.z > .35) { h = (.55 + .45 * q.z) * clamp(S, .66, 1.6); X = vec3(.35 * (p.x - .5), 1., .35 * (p.y - .5)); c = mix(uReed[0], uReed[1], q.y * q.y); wid = .045 * S; }
    A.y += h * .55; len = h; if (uFine > .5 && d < 40. + 22. * p.z) { stamp = 0.; wid = (.11 + .08 * q.x) * (.6 + .9 * S); len *= 1.12; }
    if (S < 1. && q.z < uFlower * (1. + .8 * uFine) * smoothstep(.35, .7, vn(w * .09 + 21.)) * 2.) { float t = vn(w * .07 + 60.) + .2 * (p.x - .5), k = mix(1., .56, uFine); A.y += h * .5; X = vec3(p.x - .5, .15, p.y - .5); len = .075 * k; wid = .055 * k; c = uFine > .5 && t > .60 ? uBloom[1] : uFine > .5 && t < .30 ? uBloom[2] : uBloom[0]; ao = 1.; root = -1.; stamp = -1.; }
  } else {
    float an = cv.a * 3.14159; vec2 f = vec2(cos(an), -sin(an)); float row = sin(dot(w, vec2(-f.y, f.x)) * 5.712); vec3 m = mapLod(w, clamp(log2(S) + 1., 0., 5.)); bool field = kind > 0 && kind < 10; vec4 K = uCropA[min(kind, 10)], K2 = uCropB[min(kind, 10)];
    if (field && S < 1. && q.x < K2.a * (K.a < .3 ? smoothstep(-.6, .5, row) * 1.25 : 1.)) {
      up = true; float tall = K.a * (.72 + .34 * q.z + .34 * sml), h = max(tall * .60, .17 * S); h *= min(1. + .25 * (S - 1.), 2.4); X = vec3(.30 + .35 * (p.x - .5) + .25 * vn(w * .12 + 40.), 1., .2 + .35 * (p.y - .5)); c = mix(K.rgb, K2.rgb, sat(q.y * q.y * .8 + .45 * (big - .4))); wid = (.05 + .03 * q.z) * S * (1. + .7 * smoothstep(.45, .15, K.a)); ao = .55 + .45 * q.z; A.y += h * .62; len = h; if (uFine > .5 && d < 40. + 22. * p.z) { stamp = 0.; wid = (.09 + .07 * q.x) * (.6 + .9 * S); len *= 1.1; }
    } else if (field && S > 1.) {
      // поле издали: ровная полоса, короткие тонкие мазки вдоль борозды, цвет от мазка к мазку почти не меняется
      vec2 D = f + .10 * (p.xy - .5); X = vec3(D.x, -(N.x * D.x + N.z * D.y) / N.y, D.y); c = tune(m) * (.93 + .14 * q.y) * (S < 2. ? .95 + .10 * step(0., row) : 1.); c = mix(c, tune(m) * (.96 + .08 * q.y), uSnow); len = .40 * S; wid = .055 * S; ao = .92; A.y += .03 + K.a * .7; face = .25;
    } else {
      if (!field && S < .9 && q.y < .42) { none(); return; }
      c = tune(m) * mix(.85 + .4 * q.y, .95 + .1 * q.y, uSnow); float t = vn(w * .05) * 1.6 - .5, k = S > 1. ? .66 : 1.; vec2 D = vec2(cos(t), sin(t) * .7); if (field) { D = f; c *= mix(.84 + .30 * step(0., row), .95 + .08 * step(0., row), uSnow); } else if (S < 2.) { vec2 z = vec2(cover(w + vec2(1.1, 0.)).a - cover(w - vec2(1.1, 0.)).a, cover(w + vec2(0., 1.1)).a - cover(w - vec2(0., 1.1)).a); float l = length(z); if (l > .18) D = vec2(-z.y, z.x) / l; }
      D += .3 * (p.xy - .5); X = vec3(D.x, -(N.x * D.x + N.z * D.y) / N.y, D.y); len = .58 * S * k; wid = .12 * S * k; ao = .92; A.y += .03 + .04 * q.x;
#ifdef PARAD
      if (!field) ${DAB_SOIL}
#endif
      // вблизи на дворах и дороге видны соломины и камешки
      if (!field && uFine > .5 && S < .5) { if (q.z < .07 * smoothstep(.4, .7, vn(w * .31 + 70.))) { c = mix(vec3(.50, .33, .13), vec3(.80, .60, .28), p.z); X = normalize(vec3(p.x - .5, .06, p.y - .5)); len = .07 + .10 * q.x; wid = .010; A.y += .02; ao = 1.; } else if (q.z > .982) { c = uSnow > p.y * .98 + .01 ? SNOW * 1.5 : mix(vec3(.20, .17, .17), vec3(.42, .37, .34), p.z); len = .035 + .035 * q.x; wid = len * .7; A.y += .02; ao = 1.; } }
    }
  }
  if (up) { N = vec3(.2, .6, .8); face = .9; root = root < 0. ? 0. : .42 - .20 * far; } X = normalize(X); vec3 n = up ? normalize(mix(normalize(vec3(0., .75, 0.) + uSun * .75), G, .45 * far)) : N; float vis = sunAt(A + vec3(0., .30, 0.)) * cloud(A.xz) * (up ? 1. : slopeSun(n)); float sw = up ? corner.x * .5 + .5 : 0.;
  put(corner, A, X, normalize(N), len * g, wid * g, face, .05 + .10 * p.z, p.z, vec3(.8, 0., .55) * sw * (.03 + .05 * sin(uTime * 1.4 + A.x * .3 + A.z * .2) + uVeter * (.34 + .26 * sin(uTime * 2.7 - A.x * .22 - A.z * .10) + .10 * sin(uTime * 7.1 + A.x * 1.3))) * len); vC = vec4(paint(c * 1.10, n, vis, ao, mix(vec2(.5), p.xy, (.75 - .4 * far) * (up ? 1. : 1. - .55 * uSnow)), A), root); if (!up) vC.rgb = icy(vC.rgb, c, vec3(A.x, H.x, A.z), p.xy);
}`

// плитки одного кольца: какие из них видны сейчас, решает процессор
class Ring {
  constructor (land, set, i, material, only = null) {
    this.land = land; this.set = set; this.only = only; this.lows = new Map(); this.box = new T.Box3(); this.pool = []; this.seen = []; this.tiles = Array.from({ length: MOST }, () => new T.Vector2()); this.side = set.smooth[i]?.[0] || set.beauty[i][0]; this.i = i
    this.u = { uTile: { value: this.tiles }, uRing: { value: new T.Vector4() }, uSide: { value: this.side } }; this.m = still(quads(1), material(this.u), 40 + (i + 1) % 6); this.detail('smooth')
  }
  detail (mode) { this.on = this.set[mode][this.i]; if (!this.on) return; const [, dens, size, a, b] = this.on; this.dens = dens; this.a = a; this.b = b; this.u.uRing.value.set(size, a, b, this.i) }
  low (i, j) { const k = i * 9973 + j; let v = this.lows.get(k); if (v === undefined) { v = this.only && !this.only(i * this.side, j * this.side, this.side) ? null : this.land.low(i * this.side, j * this.side, this.side); this.lows.set(k, v) } return v }
  pick (eye, frustum, lush) {
    if (!this.on) { this.m.visible = false; return }
    const s = this.side; const R = this.b * 1.18; const near = this.a * 0.8; let n = 0; const per = Math.max(1, Math.round(this.dens * s * s * lush)); const i0 = Math.floor((eye.x - R) / s); const i1 = Math.floor((eye.x + R) / s); const j0 = Math.floor((eye.z - R) / s); const j1 = Math.floor((eye.z + R) / s)
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const l = this.low(i, j); if (!l) continue; const b = this.box; b.min.set(i * s, l[0], j * s); b.max.set(i * s + s, l[1], j * s + s); const d = b.distanceToPoint(eye); if (d > R) continue
      const fx = Math.max(Math.abs(b.min.x - eye.x), Math.abs(b.max.x - eye.x)); const fz = Math.max(Math.abs(b.min.z - eye.z), Math.abs(b.max.z - eye.z)); const fy = Math.max(Math.abs(l[0] - eye.y), Math.abs(l[1] - eye.y)); if (fx * fx + fy * fy + fz * fz < near * near || !frustum.intersectsBox(b)) continue; const q = this.pool[n] || (this.pool[n] = { i: 0, j: 0, d: 0 }); q.i = i; q.j = j; q.d = d; this.seen[n++] = q
    }
    // ближние плитки первыми: дальнюю траву, которую они закрывают, видеокарта пропустит, не закрашивая
    this.seen.length = n; this.seen.sort((a, b) => a.d - b.d); n = Math.min(n, MOST); for (let k = 0; k < n; k++) this.tiles[k].set(this.seen[k].i, this.seen[k].j)
    span(this.m.geometry, per); this.m.geometry.instanceCount = n; this.m.visible = n > 0
  }
}
/** краски травы и хлебов этого года, теми же именами, что в шейдере. Между двумя такими наборами идёт смена времён года (pora.js) */
export function tones (look) {
  const c = look.crops; const order = [null, c.rye, c.oat, c.hemp, c.clover, c.flax, c.buck, c.stub, c.fallow, c.bed, null]; const v4 = (h, w) => { const q = col(h); return new T.Vector4(q.x, q.y, q.z, w) }; const one = (i, w) => order.map(q => q ? v4(q[i], q[w]) : new T.Vector4())
  return { uGrass: look.grass.map(col), uReed: look.reed.map(col), uBloom: look.bloom.map(col), uFlower: look.flower, uTall: look.tall, uCropA: one(0, 2), uCropB: one(1, 3) }
}
export function meadow (land, G, look) {
  const uniforms = { ...G, uBury: { value: 0 }, ...Object.fromEntries(Object.entries(tones(look)).map(([n, value]) => [n, { value }])) }
  return Object.assign(RINGS.beauty.map((_, i) => new Ring(land, RINGS, i, u => mat(GRASS_V, DAB_F, { ...LAY, ...(look.proezd && { defines: { PARAD: 1 } }), uniforms: { ...uniforms, ...(look.proezd && PARAD), ...u } }))), { u: uniforms })
}

// ---------------------------------------------------------------- вода: горизонтальные мазки, каждый берёт цвет из отражения
const WAVE_V = LAND + DAB_V + PICK + /* glsl */`uniform sampler2D uMirror; uniform vec3 uDeep;
void main() {
  ${CORNER}vec2 w; uvec3 s; float e = spot(w, s); vec4 H = relief(w); vec3 A = vec3(w.x, uWater + .03, w.y); float d = distance(A, uEye), g = ring(d, e), sink = uWater - H.x; if (g < .02 || sink < .02 || fract(e * 7.31) < uCalm * .62) { none(); return; }
  vec3 q = f3(rnd3(s)), p = f3(rnd3(s)), E = normalize(uEye - A), X = normalize(vec3(E.z + .12 * (p.x - .5), 0., -E.x + .12 * (p.y - .5))); float S = uRing.x, ph = uTime * (.35 + .4 * q.x) + q.y * 6.28; A += X * sin(ph) * .16 * S; float life = .55 + .45 * sin(ph * .7 + q.z * 6.28);
  vec4 C = projectionMatrix * viewMatrix * vec4(A, 1.); vec2 u = C.xy / C.w * .5 + .5; u.y += ((q.z - .5) * .035 + .006 * sin(ph)) * (1. - uCalm * .6); u.x += (q.x - .5) * .01; vec3 r = textureLod(uMirror, clamp(u, .004, .996), 0.).rgb; float f = mix(mix(.42, .74, uCalm), .95, pow(1. - sat(E.y), 3.)); vec3 c = mix(uDeep * (.8 + .4 * p.z), r * (.90 + .16 * p.z), f) + vec3(.05, .05, .045) * step(.90, q.y); if (uMoist > 0.) c = mix(c, toS(curve(airy(-E))), mistTo(-E, d) * (.75 + .25 * e));
  put(corner, A, X, vec3(0., 1., 0.), (.34 + .42 * q.x) * S * g * (.6 + .4 * life), (.045 + .05 * q.y) * S * g * life, .12, .03, p.x, vec3(0.)); vC = vec4(c, 0.); }`
export function ripples (land, G, water) {
  const only = (x, z, s) => land.pond.some(([y0, y1, x0, x1]) => x < x1 && x + s > x0 && -z > y0 && -z - s < y1)
  return WAVES.smooth.map((_, i) => new Ring(land, WAVES, i, u => mat(WAVE_V, DAB_F, { ...LAY, uniforms: { ...G, ...water, ...u } }), only))
}

// ---------------------------------------------------------------- листва: мазки вокруг тёмной сердцевины. Вдали их меньше, но они крупнее
const TREES = 100
const LEAF_V = DAB_V + TIP + /* glsl */`uniform highp usampler2D uLeaves; uniform vec4 uAt[${TREES}], uTurn[${TREES}], uLeaf; uniform vec3 uDark, uMid, uTop; uniform float uTopK, uKind, uBare, uBud, uShed, uTwigs; uniform int uAll;
vec4 sb(uint v) { return vec4(ivec4(int(v << 24), int(v << 16), int(v << 8), int(v)) >> 24) / 127.; }
void main() {
  ${CORNER}int t = gl_InstanceID, i = dabId(), k = i % uAll; vec4 at = uAt[t], tn = uTurn[t]; float left = tn.z * float(uAll) - float(i); if (left <= 0. || (uBare > 0. && uTwigs < .5 && fract(float(i) * .6180339) > (uBud > 0. ? uBud : uKind > 2. ? .20 : .30))) { none(); return; } float hold = uShed > 0. ? smoothstep(0., .10, fract(float(i) * .7548777 + tn.w * 3.1) * 1.1 - uShed * 1.1) : 1.; if (hold <= 0.) { none(); return; } float g = min(1., left / (tn.z * float(uAll) * .12)); uvec4 L = texelFetch(uLeaves, ivec2(k & 255, k >> 8), 0); vec2 a = unpackSnorm2x16(L.x), b = unpackSnorm2x16(L.y); mat3 M = mat3(tn.x, 0., -tn.y, 0., 1., 0., tn.y, 0., tn.x);
  vec3 C = vec3(a, b.x) * uLeaf.x, r = h13(float(k) * 1.37 + tn.w * 77.); if (i >= uAll) C += (h13(float(i) * .73 + 5.) - .5) * uLeaf.y * vec3(2.2, 1.5, 2.2); vec3 A = M * C * at.w + at.xyz, N = normalize(M * sb(L.w).xyz); vec3 X = normalize(normalize(M * sb(L.z).xyz) + vec3(r.x - .5, -uLeaf.w, r.y - .5)); float big = 1. / sqrt(tn.z), ao = b.y;
  float vis = sunAt(A + N * (.35 + .12 * big)) * cloud(A.xz); A += vec3(.6, .1, .8) * sin(uTime * 1.2 + A.x * .5 + A.z * .4) * .04 * sat((A.y - at.y) * .2); if (uVeter > 0.) A += vec3(.92, -.10, .38) * uVeter * (.30 + .22 * sin(uTime * 1.9 - at.x * .11) + .10 * sin(uTime * 5.3 + A.x * .8 + A.y)) * sat((A.y - at.y) * .16) * (.6 + .8 * r.x); float up = sat(N.y * .5 + .5) * ao; vec3 c = mix(uDark, uMid, smoothstep(.15, .7, up + .3 * (r.z - .5))); c = mix(c, uTop, step(1. - uTopK, r.y) * smoothstep(.0, .5, up) * (.45 + .55 * up)); c *= .86 + .28 * tn.w;
  vec2 z = uLeaf.yz * vec2(.7 + .6 * r.z, .7 + .6 * r.x) * big * g; float near = 72. * (.75 + .5 * r.y); if (uFine > .5 && distance(A, uEye) < near) { stamp = uKind; z = vec2(z.x * 1.05, z.x * (uKind > 2. ? .62 : .85)); }
  // голая крона: ветки расходятся от ствола и к краю тоньше, между ними виден воздух
  if (uBare > .0) { vec3 h = h13(float(i) * .371 + tn.w * 31.), o = vec3(0., uBare, 0.); if (uTwigs > .5) { X = normalize(M * sb(L.z).xyz + (r - .5) * .12); h.x = b.y; } else { C = o + (C - o) * mix(.30, 1.04, sqrt(h.x)); vec3 q = M * (C - o); X = normalize(normalize(q) + (r - .5) * .8 + vec3(0., uKind > 2. ? .1 : .5, 0.)); } A = M * C * at.w + at.xyz; bool white = r.y > 1. - uTopK && (up > .35 || uBud > 0.); c = white ? (uBud > 0. ? uTop * (.72 + .5 * r.z) : SNOW) : mix(uDark, uMid, r.z); stamp = -1.; ao = max(ao, .55); z = vec2(uLeaf.y * (1.1 + 1.1 * r.z), (white ? .024 : .0105) * (1.5 - .8 * h.x) * (.7 + .6 * r.x)) * vec2(pow(big, .35), mix(1., big, .30)) * g;
  // тоньше полутора точек экрана мазок не бывает, поэтому вдали веток оставляем меньше: крона сквозная, а не пятно
  if (uTwigs > .5) { float far = distance(A, uEye); if (fract(float(i) * .6180339 + tn.w) > mix(1., clamp(.55 * z.y / (uPx * far * 1.35), .14, 1.), smoothstep(6., 30., far))) { none(); return; } }
  // апрель: на голых ветках почки и первый лист, лёгкая дымка по краю кроны
  if (uBud > 0. && r.y > 1. - uTopK) { A += (h13(float(i) * 1.13 + tn.w * 9.) - .5) * .34 * at.w; z = vec2(uLeaf.y * (.22 + .26 * r.z), uLeaf.y * (.12 + .11 * r.x)) * big * g; stamp = uFine > .5 ? 1. : -1.; } }
  if (uFells > 0) { vec3 to = A + X; A = tip(A, at.xyz); X = tip(to, at.xyz) - A; }
  z *= hold * smoothstep(1.9, 3.2, distance(A, uEye)); if (z.x < .004) { none(); return; }      // листья у самого глаза расступаются: под дубом камера проходит вплотную (oblet.js)
  put(corner, A, X, N, z.x, z.y, .62, .10 * big, fract(r.x + float(i / uAll) * .37), vec3(0.)); vC = vec4(paint(c, normalize(N + vec3(0., .35, 0.) + uSun * .25), vis, .30 + .70 * ao, r.xz, A), 0.); }`
const SHAPE = { oak: [0.30, 0.112, 0.25], apple: [0.215, 0.097, 0.3], willow: [0.42, 0.105, 1.3], birch: [0.40, 0.12, 0.9] }      // мазок листвы: полдлины, полширины, насколько свисает
const RICH = 2      // во сколько раз гуще заготовленного может быть крона вблизи: лишние мазки ложатся рядом с заготовленными и мельче

/** голая ли крона: зимой у всех, весной у тех, чья порода ещё не распустилась (years.js, bare) */
export const naked = (look, kind) => look.bare === true || !!look.bare?.[kind]

export class Crowns {
  constructor (pk, name, list, look) {
    const k = name.replace(/\d/, ''); const I = pk.head.kinds[name]; const dry = naked(look, k) && !!I.twigs; const n = this.n = dry ? I.twigs : I.n; const [lc, lu, ln] = dry ? ['tc', 'tu', 'tn'] : ['lc', 'lu', 'ln']; const w = a => { const x = pk.arr(`${name}.${a}`); return new Uint32Array(x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)) }; const c = w(lc); const u = w(lu); const m = w(ln); const o = new Uint32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = c[i * 2]; o[i * 4 + 1] = c[i * 2 + 1]; o[i * 4 + 2] = u[i]; o[i * 4 + 3] = m[i] }
    const s = SHAPE[k]; const L = look.leaves[k]; const r = rng(name.length + n)
    this.u = { uLeaves: { value: table(o) }, uLeaf: { value: new T.Vector4(I.ps, s[0], s[1], s[2]) }, uDark: { value: col(L[0]) }, uMid: { value: col(L[1]) }, uTop: { value: col(L[2]) }, uTopK: { value: L[3] }, uKind: { value: k === 'willow' ? 3 : 1 }, uAll: { value: n }, uBare: { value: naked(look, k) ? I.oval[1] * 0.8 : 0 }, uBud: { value: look.bud?.[k] || 0 }, uTwigs: { value: dry ? 1 : 0 }, uShed: { value: look.shed?.[k] || 0 } }
    this.list = list.map(([x, y, z, sc, rz], id) => ({ id, p: V(x, z, -y), s: sc, c: Math.cos(rz), n: Math.sin(rz), seed: r(), ball: new T.Sphere(V(x, z + I.oval[1] * sc, -y), Math.hypot(I.oval[3], I.oval[4]) * sc * 1.15) })); this.draws = Array.from({ length: 8 }, (_, j) => this.batch(Math.ceil(n * RICH / 2 ** j), u => mat(LEAF_V, DAB_F, { ...LAY, uniforms: u }), 22))
  }
  batch (per, material, order) { const u = { ...this.u, uAt: { value: Array.from({ length: TREES }, () => new T.Vector4()) }, uTurn: { value: Array.from({ length: TREES }, () => new T.Vector4()) } }; const m = still(quads(per, 0, 0), material(u), order); return { u, m, n: 0 } }
  push (b, t, f) { if (b.n >= TREES) return; b.u.uAt.value[b.n].set(t.p.x, t.p.y, t.p.z, t.s); b.u.uTurn.value[b.n++].set(t.c, t.n, f, t.seed) }
  done (b) { b.m.geometry.instanceCount = b.n; b.m.visible = b.n > 0 }
  pick (eye, frustum, lush, most = 1) { for (const b of this.draws) b.n = 0; for (const t of this.list) t.d = t.ball.center.distanceToSquared(eye); this.list.sort((a, b) => a.d - b.d); for (const t of this.list) { const left = this.live ? this.live[t.id] : 1; if (left < 0.02 || !frustum.intersectsSphere(t.ball)) continue; const d = Math.max(t.ball.center.distanceTo(eye) - t.ball.radius * 0.6, 1); const f = left * clamp((30 / d) ** 1.6 * lush * Math.min(1, t.s * t.s), 0.02, most); let j = Math.min(7, Math.floor(-Math.log2(f / RICH))); while (j > 0 && this.draws[j].n >= TREES) j--; this.push(this.draws[j], t, f) } for (const b of this.draws) this.done(b) }
  // неподвижный набор всех деревьев: для тени и для отражения
  all (f, material) { const out = []; for (let i = 0; i < this.list.length; i += TREES) { const b = this.batch(Math.ceil(this.n * f), material, 22); for (const t of this.list.slice(i, i + TREES)) this.push(b, t, f); this.done(b); out.push(b.m) } return out }
}
export const leafShade = u => depth(LEAF_V, { uniforms: u, cut: true })
export const leafPaint = (make, u) => make(LEAF_V, DAB_F, { ...LAY, uniforms: u })

// ---------------------------------------------------------------- крыши: мазок вместо пучка соломы
const ROOF_V = DAB_V + /* glsl */`uniform highp usampler2D uSheaf; uniform vec4 uBox; uniform vec2 uThick; uniform int uAll; uniform vec3 uStraw[16];
vec4 sb(uint v) { return vec4(ivec4(int(v << 24), int(v << 16), int(v << 8), int(v)) >> 24) / 127.; }
vec4 ub(uint v) { return vec4(uvec4(v, v >> 8, v >> 16, v >> 24) & 255u) / 255.; }
void main() { ${CORNER}int id = dabId(), i = id % uAll; uvec4 K = texelFetch(uSheaf, ivec2(i & 255, i >> 8), 0); vec4 iP = vec4(unpackSnorm2x16(K.x), unpackSnorm2x16(K.y)), iQ = sb(K.z), iS = ub(K.w), q = normalize(iQ); vec3 X = rot(q, vec3(1., 0., 0.)), N = rot(q, vec3(0., 0., 1.)), A = iP.xyz * uBox.w + uBox.xyz, r = vec3(h13(iP.x * 713. + iP.z * 191. + iS.w * 7.).x, iS.zw); if (id >= uAll) { r = h13(float(id) * .917 + iS.z * 31.); A += X * (r.x - .5) * .56 + cross(N, X) * (r.y - .5) * .36 + N * (r.z - .3) * .03; } int t = int(iS.y * 255. / 60. + .5) * 4; float vis = sunAt(A + N * .30) * cloud(A.xz);
  float thick = .068 * uThick.y * (.8 + .5 * r.x); if (uFine > .5 && distance(A, uEye) < 48. * (.75 + .5 * r.y)) { stamp = 2.; thick *= 1.7; }
  vec3 a = mix(uStraw[t], uStraw[t + 1], r.x); float spot = stamp > 0. ? .38 : 1.; a = mix(a, uStraw[t + 2], step(.84, r.y) * spot); a = mix(a, uStraw[t + 3], step(.90, r.z) * .6 * spot); a = mix(a, mix(a, vec3(dot(a, vec3(.3, .55, .15))), .35) * .85, uSnow); if (uSnow > .01 && N.y > .2 && r.y < uSnow * .97 * smoothstep(.16, .40, vn(vec2(A.x + A.z * .7, A.y * 1.3) * .8) + .5 * (N.y - .45))) { a = SNOW * (.94 + .1 * r.z); stamp = -1.; thick *= 1.5; }
  vC = vec4(paint(a * 1.12, normalize(N + X * .1), vis, .35 + .65 * iS.x, mix(vec2(.5), r.yz, stamp > 0. ? .45 : mix(1., .5, uSnow)), A), 0.); put(corner, A + X * .16, X, N, .36 * uThick.x * (.8 + .5 * r.z), thick, 0., .02 + .10 * r.x, r.y, vec3(0.)); }`
const STRAW = ['#cfa25f', '#a9834f', '#e6c587', '#9d9186', '#e4c076', '#c69c56', '#f3dda6', '#bd9864', '#a2917a', '#82725f', '#c2ae8c', '#6d6660', '#94855c', '#746a4a', '#b8a270', '#67694a'].map(col)      // обычная, свежая, старая, замшелая
export function roof (pk, key, o) {
  const n = o.straw.n; const w = k => { const a = pk.arr(`${key}.${k}`); return new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4) }; const p = w('sp'); const a = w('sq'); const b = w('ss'); const t = new Uint32Array(n * 4); for (let i = 0; i < n; i++) { t[i * 4] = p[i * 2]; t[i * 4 + 1] = p[i * 2 + 1]; t[i * 4 + 2] = a[i]; t[i * 4 + 3] = b[i] }
  const g = quads(n); const m = o.straw.mid.map((v, i) => v + o.at[i]); const u = { uSheaf: { value: table(t) }, uBox: { value: new T.Vector4(...m, o.straw.half) }, uThick: { value: new T.Vector2() }, uAll: { value: n }, uStraw: { value: STRAW } }
  g.boundingSphere = new T.Sphere(V(...m), o.straw.half * 1.5); const q = new T.Mesh(g, mat(ROOF_V, DAB_F, { ...LAY, uniforms: u })); q.matrixAutoUpdate = false; q.renderOrder = 20; const c = V(...m); q.userData.points = pk.arr(`${key}.sp`)
  return { m: q, pick (eye, lush, most) { const f = clamp((30 / Math.max(c.distanceTo(eye) - o.straw.half * 0.7, 1)) ** 1.25 * lush, 0.03, most); span(g, Math.ceil(n * f)); u.uThick.value.set(0.9 / f ** (f > 1 ? 0.25 : 0.5), 0.9 / f ** (f > 1 ? 0.55 : 0.5)) } }
}

// ---------------------------------------------------------------- плетни: звено сплетает видеокарта. Вдали прутьев меньше, но они толще
const WATTLE_V = DAB_V + /* glsl */`in vec4 iA, iB; uniform vec2 uWeave; uniform vec3 uTwig[4];
void main() {
  ${CORNER}int i = dabId(), rows = int(uWeave.x), cells = int(uWeave.y), all = rows * cells; float c = cos(iA.w), s = sin(iA.w), L = iB.y, u, h, len, wid, ao; vec3 r = h13(float(i) * 1.618 + iB.z * 431.), z = h13(float(i) * 2.718 + iB.z * 173. + 7.), side = vec3(s, 0., c), X, N, a;
  if (i < all) { int j = i / cells, k = i - j * cells; float up = float(j) / float(rows - 1); u = (float(k) + .5 + (r.x - .5) * .5) * L / float(cells); h = .1 + 1.05 * up + (r.y - .5) * .05; X = vec3(c, -iB.x + (r.z - .5) * .16, -s); N = vec3(s, .12, c); len = L * .72 / float(cells); wid = .68 / float(rows); ao = .5 + .45 * up; a = uTwig[int(z.x * 3.99)];
    if (uFine > .5) { float f = ((j + k) & 1) == 0 ? 1. : -1.; X += side * f * .10; h -= .02 * z.y; }
    if (uSnow > .01 + .98 * r.z && (j == rows - 1 || (j < 2 && z.y > .35))) { a = SNOW; X.y *= .3; wid *= j < 2 ? 1.3 : 1.7; h += j < 2 ? 0. : .05; N = normalize(vec3(s * .4, 1., c * .4)); ao = .9; } }
  else { int k = i - all; u = (float(k) + .3) * L / 4.; h = .68; X = vec3((r.x - .5) * .12, 1., (r.y - .5) * .12); N = side; len = .62 + .16 * r.z; wid = .045; ao = .9; a = uTwig[(k & 1) == 1 ? 3 : 2]; }
  vec3 A = iA.xyz + vec3(c * u, h - sin(iB.x) * u, -s * u); X = normalize(X); N = normalize(N); float vis = sunAt(A + N * .25 + vec3(0., .1, 0.)) * cloud(A.xz); vec3 n = dot(N, uEye - A) < 0. ? -N : N;
  vC = vec4(paint(a * 1.10, n, vis, ao, mix(vec2(.5), z.yz, .75), A), 0.); put(corner, A, X, N, len, wid, .35, .02 + .08 * z.y, z.z, vec3(0.)); }`
const TWIG = ['#957a58', '#776046', '#b0946e', '#66523c'].map(col)
const WEAVE = { smooth: [[11, 3, 60], [7, 3, 115], [5, 2, 1e9]], beauty: [[17, 4, 42], [11, 3, 105], [7, 2, 1e9]] }      // рядов прутьев, прутьев в ряду, до какого расстояния
export class Wattle {
  constructor (list) { const r = rng(5); this.list = list.map(([x, y, z, rz, tilt, len]) => ({ a: [x, z, -y, rz], b: [tilt, len, r(), 0], ball: new T.Sphere(V(x + Math.cos(rz) * len / 2, z + 0.65, -y - Math.sin(rz) * len / 2), len * 0.55 + 0.7) })); this.draws = WEAVE.smooth.map(() => this.batch(u => mat(WATTLE_V, DAB_F, { ...LAY, uniforms: u }))); this.detail('smooth') }
  batch (material) { const g = quads(1, 0, 0); const at = ['iA', 'iB'].map(k => { const a = new T.InstancedBufferAttribute(new Float32Array(this.list.length * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a }); const u = { uWeave: { value: new T.Vector2() }, uTwig: { value: TWIG } }; return { g, at, u, m: still(g, material(u), 25), ids: [], sum: -1 } }
  weave (b, [rows, cells, far]) { b.u.uWeave.value.set(rows, cells); span(b.g, rows * cells + 4); b.far = far }
  detail (mode) { this.draws.forEach((b, i) => this.weave(b, WEAVE[mode][i])) }
  put (b) { let sum = b.ids.length; for (const i of b.ids) sum = (sum * 31 + i) | 0; if (sum !== b.sum) { b.sum = sum; b.ids.forEach((i, k) => { b.at[0].set(this.list[i].a, k * 4); b.at[1].set(this.list[i].b, k * 4) }); for (const a of b.at) a.needsUpdate = true; b.g.instanceCount = b.ids.length } b.m.visible = b.ids.length > 0 }
  pick (eye, frustum) { for (const b of this.draws) b.ids.length = 0; if (!this.off) this.list.forEach((t, i) => { if (!frustum.intersectsSphere(t.ball)) return; const d = t.ball.center.distanceTo(eye); this.draws.find(b => d < b.far).ids.push(i) }); for (const b of this.draws) this.put(b) }
  all () { const b = this.batch(u => depth(WATTLE_V, { uniforms: u, cut: true })); this.weave(b, WEAVE.smooth[0]); b.ids = this.list.map((_, i) => i); this.put(b); return b.m }
}

// ---------------------------------------------------------------- отдельные мазки со своими местами: грядки, дальний лес
const SET_V = DAB_V + /* glsl */`uniform sampler2D uSet; uniform float uFace, uRoot;
void main() { ${CORNER}int i = dabId(); ivec2 t = ivec2((i & 255) * 4, i >> 8); vec4 iP = texelFetch(uSet, t, 0), iD = texelFetch(uSet, t + ivec2(1, 0), 0), iN = texelFetch(uSet, t + ivec2(2, 0), 0), iC = texelFetch(uSet, t + ivec2(3, 0), 0); vec3 A = iP.xyz, X = normalize(iD.xyz), N = normalize(iN.xyz), r = h13(iP.w * 531.7 + A.x); float vis = sunAt(A + N * .25 + vec3(0., .1, 0.)) * cloud(A.xz); vec3 n = uFace > .8 ? normalize(vec3(0., .75, 0.) + uSun * .75) : dot(N, uEye - A) < 0. ? -N : N; vC = vec4(paint(iC.rgb * 1.10, n, vis, iC.a, mix(vec2(.5), r.xy, .75), A), uRoot); put(corner, A, X, N, iD.w, iN.w, uFace, .02 + .08 * r.z, r.z, vec3(0.)); }`
// more: чем ещё умножить цвет мазка, например мокрой дорогой 1837 года
export const setMat = (face, root, more = null) => t => more ? mat(SET_V.replace('iC.rgb * 1.10', 'iC.rgb * 1.10 * ' + more.k).replace('void main', more.head + ' void main'), DAB_F, { ...LAY, uniforms: { ...more.uniforms, uSet: { value: t }, uFace: { value: face }, uRoot: { value: root } } }) : mat(SET_V, DAB_F, { ...LAY, uniforms: { uSet: { value: t }, uFace: { value: face }, uRoot: { value: root } } })
export const setShade = face => t => depth(SET_V, { uniforms: { uSet: { value: t }, uFace: { value: face }, uRoot: { value: 0 } }, cut: true })

// ---------------------------------------------------------------- небо: сначала гладкое, поверх него широкие мазки того же неба
export const SKY = /* glsl */`uniform vec3 uSkyD[14], uSkyE[14]; uniform vec2 uCover; uniform vec4 uFlash; uniform vec4 uBolt;
// краски неба: у горизонта от солнца и к солнцу (0, 1), выше (2, 3), над головой 4, сияние 5, кучевые: тень 6, свет 7 и 8, перистые 9 и 10, облака над головой: тень 11, свет 12 и 13
vec3 hue(int i) { return mix(uSkyD[i], uSkyE[i], uEve); }
// uEve: день или закат. uDrift: облака и мазки плывут вокруг, цвет мазок уносит с собой
vec3 clear(vec3 d) {
  float el = d.y, az = atan(d.x, -d.z), E = uEve; float s = sat(dot(normalize(d.xz), normalize(uDawn.xz)) * .5 + .5);
  // вспышка вдали: её видно за тучами у горизонта, и снизу она подсвечивает сами тучи
  float fl = 0.; if (uFlash.z > .001) { float da = abs(mod(az - uFlash.x + 3.14159, 6.28318) - 3.14159); fl = uFlash.z * exp(-da * da / uFlash.w) * exp(-max(el - uFlash.y, 0.) * uBolt.w); }
  vec3 low = mix(hue(0), hue(1), pow(s, 1.5)), mid = mix(mix(uSkyD[2], uSkyD[3], pow(s, 2.2)), mix(uSkyE[2], uSkyE[3], pow(s, 1.8)), E), top = hue(4);
  vec3 c = mix(low, mid, smoothstep(.0, .13 + .10 * E, el)); c = mix(c, top, smoothstep(.09, .60 + .12 * E, el)); c += hue(5) * pow(sat(dot(d, normalize(uDawn - vec3(0., .16 * E, 0.)))), 9. - 3. * E) * .55; c += vec3(1.5, .80, .42) * uBolt.rgb * fl;
  // кучевые облака у горизонта, свет слева и сверху
  vec2 p = vec2((az - uDrift) * 3.1 + 1.7, el * 8.5); float big = fbm(p + 4.2), den = big + .16 * (fbm(p * 3.1) - .5) - .565 + uCover.x + .16 * smoothstep(.02, .09, el) - .34 * smoothstep(.17, .34, el); float m = smoothstep(.0, .055, den);
  vec2 q = p + vec2(-.16, .20); float lit = sat(.5 + 3.4 * (big + .16 * (fbm(p * 3.1) - .5) - fbm(q + 4.2) - .16 * (fbm(q * 3.1) - .5))); vec3 cl = mix(hue(6), mix(hue(7), hue(8), s), smoothstep(.20, .80, lit)) + vec3(1.25, .62, .30) * uBolt.rgb * fl * (.25 + .9 * (1. - lit)); c = mix(c, mix(cl, low, smoothstep(.09, .0, el) * .75), m * .94);
  // высокие перистые: на закате горят
  mat2 R = mat2(cos(uDrift), -sin(uDrift), sin(uDrift), cos(uDrift)); vec2 h = R * d.xz / (el + .10); float w = smoothstep(.50, .80, fbm(vec2(h.x * .55 + h.y * .2, h.y * 1.5))) * smoothstep(.16, .40, el); c = mix(c, mix(hue(9), hue(10), s), w * .55); if (el < .28) return c;
  // облака над головой: их видно, только когда камера смотрит в небо (nebo.js). Свет от солнца сбоку
  vec2 g = h * 2.1 + 5.3, l = R * normalize(uDawn.xz) * .17; float b = fbm(g) + .20 * (fbm(g * 2.9) - .5) + uCover.y, n = fbm(g + l) + .20 * (fbm((g + l) * 2.9) - .5) + uCover.y, a = smoothstep(.0, .05, b - .50) * smoothstep(.30, .50, el), f = smoothstep(.15, .85, sat(.42 + 3.6 * (b - n)));
  return mix(c, mix(hue(11), mix(hue(12), hue(13), .35 + .65 * s), f) + vec3(1.1, .58, .32) * uBolt.rgb * fl * (.2 + .8 * (1. - f)), a * .92); }
// гроза вдали (horovod.js): растёт из-за горизонта, верх ещё в закате, низ сизый, под ним полоса дождя. uTucha: азимут середины, высота, полуширина (радианы; ноль: тучи нет), отсвет заката; uTuchaB: где у неё низ, сколько дождя, её время, насколько выше низ у солнца
uniform vec4 uTucha, uTuchaB;
vec3 heaven(vec3 d) {
  vec3 c = clear(d); if (uTucha.z < .001) return c; float el = d.y, az = atan(d.x, -d.z), H0 = uTucha.y, x = (mod(az - uTucha.x + 3.14159, 6.28318) - 3.14159) / uTucha.z, far = abs(x); if (far > 1.5 || el > H0 * 1.7 + .04) return c;
  float s = sat(dot(normalize(d.xz), normalize(uDawn.xz)) * .5 + .5), side = sign(sin(atan(uDawn.x, -uDawn.z) - az)), size = .10 + .34 * H0, T = uTuchaB.z; vec2 p = vec2(az, el * 1.2) / size + vec2(-.006, -.012) * T; float big = fbm(p * .8 + 3.), fine = fbm(p * 2.4 + 9.), puff = 1. - abs(2. * fine - 1.);
  // верх клубится: к середине выше, к краям уступами сходит на нет
  float top = H0 * (1. - .62 * smoothstep(.12, 1.20, far)) * smoothstep(1.50, 1.02, far) * (.62 + .76 * big) + .12 * H0 * (puff - .6), e = top - el, m = smoothstep(0., .008 + .03 * H0, e); if (m < .002) return c;
  vec2 q = p + vec2(side * .30, .34); float lit = sat(.5 + 3. * (big + .5 * fine - fbm(q * .8 + 3.) - .5 * fbm(q * 2.4 + 9.))), h = sat(el / max(top, .01)), rim = smoothstep(.30 * H0 + .02, 0., e);
  float fl = 0.; if (uFlash.z > .001) { float da = abs(mod(az - uFlash.x + 3.14159, 6.28318) - 3.14159); fl = uFlash.z * exp(-da * da / uFlash.w) * exp(-abs(el - uFlash.y) * uBolt.w); }
  // сизая, почти чёрная внизу. Закат достаёт только до верхних клубов, со своей стороны, а пока туча далеко, её голубит воздух
  vec3 low = mix(vec3(.012, .019, .046), vec3(.040, .030, .050), s * s), body = mix(low, mix(vec3(.048, .062, .125), vec3(.095, .070, .105), s * s), smoothstep(.10, .95, h) * (.25 + 1.05 * lit)), sun = mix(vec3(.60, .33, .30), vec3(1.50, .66, .26), s * s);
  body = mix(body, sun, uTucha.w * (.18 * smoothstep(.45, 1., h) + .82 * rim * smoothstep(.38, .75, lit)) * .85); body = mix(body, mix(vec3(.20, .20, .33), vec3(.62, .36, .30), s * s), uTucha.w * uTucha.w * smoothstep(.34, .13, H0) * .62); body += vec3(1.05, .85, .62) * uBolt.rgb * fl * (.20 + 1.2 * puff * puff);
  // под низом тучи видно небо за ней, у солнца последняя щель света. Правее её закрывает дождь
  float base = uTuchaB.x * (.80 + .4 * fbm(vec2(az * 9., 2.))) + uTuchaB.w * smoothstep(.930, .995, s), under = smoothstep(base + .014, base - .010, el), wet = uTuchaB.y * smoothstep(.95, .25, abs(x - .12)) * (.55 + .45 * fbm(vec2(az * 60. + el * 26., el * 5. + T * .05))); vec3 rain = mix(low * 1.6, c, .22);
  return mix(c, mix(body, mix(c * .90, rain, sat(wet)), under), m * .97); }
`
const SKY_V = SKY + DAB_V + /* glsl */`uniform sampler2D uSet;
void main() { ${CORNER}int i = dabId(); vec4 iA = texelFetch(uSet, ivec2(i & 255, i >> 8), 0); float az = iA.x + uDrift, el = iA.y; vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)), X = vec3(cos(az), 0., sin(az)), Y = cross(X, d); float a = (iA.z - .5) * .7; vec3 r = h13(iA.z * 917.); vec3 u = X * cos(a) + Y * sin(a), v = Y * cos(a) - X * sin(a); vec3 q = d + u * (corner.x * iA.w) + v * (corner.y * iA.w * .27);
  gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(q, 1.); gl_Position.z = gl_Position.w * .99999; vUv = cell(floor(r.x * 16.), corner * .5 + .5); vT = .5; vS = 0.; vec3 c = heaven(normalize(d)); c *= .95 + .10 * r.y; c *= mix(vec3(1.04, 1., .95), vec3(.95, 1., 1.06), r.z); vC = vec4(toS(curve(c)), 0.); if (uClear > 0.) vC.rgb = mix(vC.rgb, toS(curve(airy(d))), skyMist(normalize(d))); }`
export function sky () {
  const r = rng(7); const a = []; const lay = list => { const from = a.length / 4; for (const [n, e0, e1, w0, w1] of list) for (let i = 0; i < n; i++) a.push(r() * 6.2832, e0 + (e1 - e0) * r(), r(), w0 + (w1 - w0) * r()); return [a.length / 4 - from, from] }
  const smooth = lay([[1400, 0, 1.5, 0.16, 0.26], [5200, -0.05, 0.75, 0.075, 0.12], [7600, -0.05, 0.36, 0.04, 0.07]]); const beauty = lay([[1400, 0, 1.5, 0.16, 0.26], [8000, -0.05, 0.75, 0.05, 0.085], [15000, -0.05, 0.40, 0.024, 0.045]])
  // выше обычного взгляда мазки редкие. Пока камера смотрит вверх (nebo.js), рисуем ещё и эти
  const high = lay([[9000, 0.55, 1.42, 0.05, 0.10]]); high[0] += beauty[0]; high[1] = beauty[1]
  const m = still(quads(1), mat(SKY_V, DAB_F, { ...LAY, depthWrite: false, uniforms: { uSet: { value: table(new Float32Array(a)) } } }), 71); const sets = { smooth, beauty }; const detail = mode => span(m.geometry, ...sets[mode]); detail('smooth'); return { m, detail, high: on => span(m.geometry, ...(on ? high : beauty)) }
}

// ---------------------------------------------------------------- дым: мазки поднимаются от трубы и тают
const SMOKE_V = DAB_V + /* glsl */`uniform sampler2D uSet; uniform float uBig, uPuff; out float vFade;
void main() { ${CORNER}int i = dabId(); vec4 iP = texelFetch(uSet, ivec2(i & 255, i >> 8), 0); vec3 r = h13(iP.w * 917.), z = h13(iP.w * 313. + 5.); float t = fract(r.x + uTime * (.030 + .010 * r.y) / sqrt(uBig)), w = .15 + 1.5 * t; vec3 A = iP.xyz + uBig * vec3((6.5 + 9. * uVeter) * t * t + (z.x - .5) * w + .5 * sin(uTime * .4 + t * 5.), -.1 + 7.8 * t - 1.6 * t * t, 1.4 * t * t + (z.y - .5) * w), X = normalize(vec3(.35 + 1.3 * t, 1. - .55 * t, .2)); vFade = uPuff * smoothstep(0., .04, t) * (1. - t) * (1. - t);
  float vis = cloud(A.xz); vC = vec4(paint(vec3(.70, .62, .66) * 1.1, normalize(vec3(0., .75, 0.) + uSun * .75), vis, 1., mix(vec2(.5), z.yz, .7), A), .1); put(corner, A, X, vec3(0., .4, .9), uBig * (.35 + 1.05 * t), uBig * (.11 + .42 * t), .95, 0., z.z, vec3(0.)); }`
const SMOKE_F = DAB_F.replace('in float vT, vS;', 'in float vT, vS, vFade;').replace('smoothstep(.22, .62, b.r)', 'smoothstep(.22, .9, b.r) * .52 * vFade')
/** list: откуда идёт, [x, y, высота]. big: во сколько раз клуб больше печного */
export function smoke (list, big = 1) { const r = rng(3); const a = []; for (const [x, y, z] of list) for (let i = 0; i < 60; i++) a.push(x, z, -y, r()); return still(quads(a.length / 4), mat(SMOKE_V, SMOKE_F, { transparent: true, depthWrite: false, uniforms: { uSet: { value: table(new Float32Array(a)) }, uBig: { value: big }, uPuff: { value: 1 } } }), 90) }

// ---------------------------------------------------------------- снег идёт: хлопья в коробке вокруг зрителя, вышел за край и вернулся с другой стороны
// uFall больше единицы: метель, лишние хлопья летят у самых глаз. uPetal: 1 лепестки, 2 сухие листья
const FLAKES = 12000; const FLAKE_V = DAB_V + /* glsl */`
void main() { ${CORNER}float i = float(dabId()); vec3 r = h13(i * .731 + 3.), z = h13(i * .417 + 11.); vec3 B = i < ${FLAKES * 0.45}. || i >= ${FLAKES}. ? vec3(16., 11., 16.) : vec3(52., 30., 52.); vec3 w = vec3(sin(uTime * (.6 + z.x) + z.y * 6.3), 0., cos(uTime * (.5 + z.y) + z.x * 6.3)) * .25; vec3 A = uEye + mod(r * B + uDrop * (.75 + .5 * z.z) + w - uEye + uJump, B) - B * .5; float d = distance(A, uEye), pk = uPetal <= 0. ? 0. : smoothstep(z.x * .6, z.x * .6 + .4, uPetal), dry = sat(uPetal - 1.), storm = smoothstep(1., 1.4, uFall), k = (1. - smoothstep(B.x * .36, B.x * .5, d)) * mix(smoothstep(2., 7., d), smoothstep(1. - .5 * pk, 2.8 - 1.2 * pk, d), max(storm, pk * .35 * (1. - dry))); if (k < .02 || uWall.w > .5 && dot(A.xz - uWall.xz, uWallN.xy) > -.1) { none(); return; }
  vec3 E = normalize(uEye - A), X = normalize(cross(E, vec3(.1, 1., .2)) + (z - .5) * .8); float s = mix(.012 + .020 * z.y * z.y, .019 + .016 * z.y, pk) * k * (1. + .7 * dry);
  // лепесток крупнее, вытянут, кружится и поворачивается к нам то плашмя, то ребром
  float turn = pk * (r.z * 6.283 + uTime * (z.x - .5) * 2.6); X = X * cos(turn) + normalize(cross(E, X)) * sin(turn); float edge = mix(1., .28 + .72 * abs(cos(uTime * (1.1 + 1.6 * z.y) + r.y * 6.283)), pk);
  vec3 G = uGust - E * dot(uGust, E); float g = length(G), blow = (1. - pk) * smoothstep(1.5, 5., g); if (blow > 0.) { X = normalize(mix(X * sign(dot(X, G) + 1e-4), G / g, blow)); s *= 1. + .35 * blow * z.z; }
  put(corner, A, X, E, s * mix(1.25, 1.45, pk) * (1. + 3.2 * blow), s * edge * (1. - .50 * blow), 1., 0., z.x, vec3(0.)); vC = vec4(paint(mix(vec3(1.10, 1.06, 1.04), mix(mix(vec3(.95, .55, .58), vec3(1.05, .92, .88), sqrt(r.x)), mix(vec3(.30, .13, .05), vec3(.72, .38, .10), r.x), dry), pk), vec3(0., 1., 0.), cloud(A.xz), 1., vec2(.5), A), 0.); if (pk < 1.) vC.rgb = mix(vC.rgb, vec3(dot(vC.rgb, vec3(.2, .4, .4))) * vec3(1.22, 1.22, 1.28), .7 * (1. - pk)); }`
const FLAKE_F = `in vec2 vUv; in vec4 vC; in float vT, vS; out vec4 o; void main() { vec2 q = fract(vUv * vec2(4., 14.6666)) * 2. - 1.; float a = 1. - dot(q, q); if (a < .05) discard; o = vec4(vC.rgb, smoothstep(.05, .6, a)); }`
export function snowfall () { const m = still(quads(1), mat(FLAKE_V, FLAKE_F, { ...LAY }), 88); return { m, step () { const n = Math.round(FLAKES * U.uFall.value); m.visible = n > 0; span(m.geometry, Math.max(n, 1)) } } }

// ---------------------------------------------------------------- пятна облачных теней: мягкий узор, который повторяется без шва
export function fluff (n = 256) {
  const r = rng(12); const out = new Float32Array(n * n); for (const [c, a] of [[4, 1], [8, 0.55], [16, 0.3], [32, 0.14]]) { const g = Float32Array.from({ length: c * c }, r); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / n * c; const v = j / n * c; const p = Math.floor(u); const q = Math.floor(v); let s = u - p; let t = v - q; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t); const w = (x, y) => g[(y % c) * c + x % c]; out[j * n + i] += a * ((w(p, q) * (1 - s) + w(p + 1, q) * s) * (1 - t) + (w(p, q + 1) * (1 - s) + w(p + 1, q + 1) * s) * t) } }
  const o = new Uint8Array(n * n * 4); let lo = 1e9; let hi = -1e9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v) } for (let i = 0; i < n * n; i++) o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = o[i * 4 + 3] = (out[i] - lo) / (hi - lo) * 255; return data(o, n, n, { filter: T.LinearFilter, wrap: T.RepeatWrapping })
}

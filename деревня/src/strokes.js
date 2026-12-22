// Мазки, из которых сложена деревня: трава и пашня, листва, солома, небо, вода, дым.
import { T, V, DAB_V, DAB_F, LAY, QUAD, clamp, col, data, depth, inst, mat, rng, still } from './core.js'
import { LAND } from './land.js'

const PCG = 'uvec3 rnd3(inout uvec3 s) { s = pcg(s); return s; } vec3 f3(uvec3 v) { return vec3(v) / 4294967295.; }'
const bare = count => { const g = new T.InstancedBufferGeometry(); g.setAttribute('corner', QUAD.p); g.setIndex(QUAD.i); g.instanceCount = count; return g }

// ---------------------------------------------------------------- земля: мазки травы и пашни расставляет видеокарта, плитками вокруг зрителя
// плитка в метрах, мазков на метр, крупность мазка, где ближняя и дальняя граница кольца
const RINGS = [[8, 22, 0.66, 0, 34], [16, 7.5, 0.96, 34, 66], [32, 1.7, 1.8, 66, 120], [64, 0.36, 3.6, 120, 215], [128, 0.075, 7, 215, 440]]
const MOST = 96
const PICK = /* glsl */`in vec2 corner; uniform vec2 uTile[${MOST}]; uniform vec4 uRing; uniform float uSide; uniform int uPer; ${PCG}
// где мазок и как далеко; кольца переходят друг в друга постепенно, мазок вырастает и тает, а не выскакивает
float spot(out vec2 w, out uvec3 s) { int t = gl_InstanceID / uPer; ivec2 c = ivec2(uTile[t]); s = uvec3(uint(gl_InstanceID - t * uPer), uint(c.x + 4096), uint(c.y + 4096) + uint(uRing.w) * 65536u); vec3 r = f3(rnd3(s)); w = (vec2(c) + r.xy) * uSide; return r.z; }
float ring(float d, float e) { float k = 1. + .3 * (e - .5), a = uRing.y * k, b = uRing.z * k; return (a > 0. ? smoothstep(a * .95, a * 1.03, d) : 1.) * (1. - smoothstep(b * .95, b * 1.03, d)); }
`
const GRASS_V = LAND + DAB_V + PICK + /* glsl */`uniform vec3 uGrass[6], uReed[2]; uniform vec4 uBloom, uCropA[11], uCropB[11]; uniform float uTall;
void main() {
  vec2 w; uvec3 s; float e = spot(w, s); vec4 H = relief(w); vec3 A = vec3(w.x, H.x, w.y); float d = distance(A, uEye), g = ring(d, e); vec4 cv = cover(w); int kind = int(cv.g * 255. / 16. + .5); if (g < .02 || (kind == 10 && H.x < uWater)) { none(); return; }
  vec3 q = f3(rnd3(s)), p = f3(rnd3(s)), N = slope(H), X, c; float S = uRing.x, len, wid, ao, face = 0., root = 0.; bool up = false; float sml = vn(w * .45), big = vn(w * .06 + 5.) * .62 + vn(w * .13 + 9.) * .38;
  if (kind == 0 && cv.r > .3 + .5 * q.x) {
    up = true; float f = clamp(big * 2.6 - .5, 0., 1.99); int i = int(f); c = mix(uGrass[i], uGrass[i + 1], sat(sml * 1.4 - .2)); if (q.y > .86) c = uGrass[4]; else if (q.y < .16) c = uGrass[5];
    float h = (.26 + .30 * cv.b + .26 * sml) * min(S * 1.15, 2.2) * uTall, ln = .25 + 1.25 * vn(w * .10 + 9.); X = vec3(.75 * ln + .7 * (p.x - .5), 1., .40 * ln + .5 * (p.y - .5)); wid = (.045 + .055 * q.y * q.y + .03 * q.x) * S; ao = .50 + .50 * sml; float sh = H.x - uWater;
    if (sh < .75 && sh > -.2 && S < 4. && vn(w * .17 + 3.) > .46 && p.z > .35) { h = (.55 + .45 * q.z) * min(S, 1.6); X = vec3(.35 * (p.x - .5), 1., .35 * (p.y - .5)); c = mix(uReed[0], uReed[1], q.y * q.y); wid = .045 * S; }
    A.y += h * .55; len = h; if (S < 1. && q.z < uBloom.a * smoothstep(.35, .7, vn(w * .09 + 21.)) * 2.) { A.y += h * .5; X = vec3(p.x - .5, .15, p.y - .5); len = .075; wid = .055; c = uBloom.rgb; ao = 1.; root = -1.; }
  } else {
    float an = cv.a * 3.14159; vec2 f = vec2(cos(an), -sin(an)); float row = sin(dot(w, vec2(-f.y, f.x)) * 5.712); vec3 m = mapLod(w, clamp(log2(S) + 1., 0., 5.)); bool field = kind > 0 && kind < 10; vec4 K = uCropA[min(kind, 10)], K2 = uCropB[min(kind, 10)];
    if (field && q.x < K2.a * (K.a < .3 && S < 2. ? smoothstep(-.6, .5, row) * 1.25 : 1.)) {
      up = true; float tall = K.a * (.72 + .34 * q.z + .34 * sml), h = max(tall * .60, .17 * S); h *= min(1. + .25 * (S - 1.), 2.4); X = vec3(.30 + .35 * (p.x - .5) + .25 * vn(w * .12 + 40.), 1., .2 + .35 * (p.y - .5)); c = mix(K.rgb, K2.rgb, sat(q.y * q.y * .8 + .45 * (big - .4))); wid = (.05 + .03 * q.z) * S * (1. + .7 * smoothstep(.45, .15, K.a)); ao = .55 + .45 * q.z; A.y += h * .62; len = h;
    } else {
      if (!field && uRing.w < .5 && q.y < .42) { none(); return; }
      c = tune(m) * (.85 + .4 * q.y); float t = vn(w * .05) * 1.6 - .5; vec2 D = vec2(cos(t), sin(t) * .7); if (field) { D = f; if (S < 2.) c *= .84 + .30 * step(0., row); } else if (S < 2.) { vec2 z = vec2(cover(w + vec2(1.1, 0.)).a - cover(w - vec2(1.1, 0.)).a, cover(w + vec2(0., 1.1)).a - cover(w - vec2(0., 1.1)).a); float l = length(z); if (l > .18) D = vec2(-z.y, z.x) / l; }
      D += .3 * (p.xy - .5); X = vec3(D.x, -(N.x * D.x + N.z * D.y) / N.y, D.y); len = .58 * S; wid = .12 * S; ao = .92; A.y += .03 + .04 * q.x;
    }
  }
  if (up) { N = vec3(.2, .6, .8); face = .9; root = root < 0. ? 0. : .42; } X = normalize(X); float vis = sunAt(A + vec3(0., .30, 0.)) * cloud(A.xz); vec3 n = up ? normalize(vec3(0., .75, 0.) + uSun * .75) : N; float sw = up ? corner.x * .5 + .5 : 0.;
  put(corner, A, X, normalize(N), len * g, wid * g, face, .05 + .10 * p.z, p.z, vec3(.8, 0., .55) * sw * (.03 + .05 * sin(uTime * 1.4 + A.x * .3 + A.z * .2)) * len); vC = vec4(paint(c * 1.10, n, vis, ao, mix(vec2(.5), p.xy, .75), A), root);
}`

// плитки одного кольца: какие из них видны сейчас, решает процессор
class Ring {
  constructor (land, [side, dens, size, a, b], i, material, only = null) {
    this.land = land; this.side = side; this.dens = dens; this.a = a; this.b = b; this.only = only; this.lows = new Map(); this.box = new T.Box3(); this.tiles = Array.from({ length: MOST }, () => new T.Vector2())
    this.u = { uTile: { value: this.tiles }, uRing: { value: new T.Vector4(size, a, b, i) }, uSide: { value: side }, uPer: { value: 1 } }; this.m = still(bare(0), material(this.u), 40 + i)
  }
  low (i, j) { const k = i * 9973 + j; let v = this.lows.get(k); if (v === undefined) { v = this.only && !this.only(i * this.side, j * this.side, this.side) ? null : this.land.low(i * this.side, j * this.side, this.side); this.lows.set(k, v) } return v }
  pick (eye, frustum, lush) {
    const s = this.side; const R = this.b * 1.18; const near = this.a * 0.8; let n = 0; const per = Math.max(1, Math.round(this.dens * s * s * lush)); const i0 = Math.floor((eye.x - R) / s); const i1 = Math.floor((eye.x + R) / s); const j0 = Math.floor((eye.z - R) / s); const j1 = Math.floor((eye.z + R) / s)
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const l = this.low(i, j); if (!l) continue; const b = this.box; b.min.set(i * s, l[0], j * s); b.max.set(i * s + s, l[1], j * s + s); const d = b.distanceToPoint(eye); if (d > R) continue
      const fx = Math.max(Math.abs(b.min.x - eye.x), Math.abs(b.max.x - eye.x)); const fz = Math.max(Math.abs(b.min.z - eye.z), Math.abs(b.max.z - eye.z)); const fy = Math.max(Math.abs(l[0] - eye.y), Math.abs(l[1] - eye.y)); if (fx * fx + fy * fy + fz * fz < near * near || !frustum.intersectsBox(b)) continue; if (n < MOST) this.tiles[n++].set(i, j)
    }
    this.u.uPer.value = per; this.m.geometry.instanceCount = n * per; this.m.visible = n > 0; return n
  }
}
export function meadow (land, G, look) {
  const c = look.crops; const order = [null, c.rye, c.oat, c.hemp, c.clover, c.flax, c.buck, c.stub, c.fallow, c.bed, null]; const v4 = (h, w) => { const q = col(h); return new T.Vector4(q.x, q.y, q.z, w) }; const none = new T.Vector4()
  const uniforms = { ...G, uGrass: { value: look.grass.map(col) }, uReed: { value: look.reed.map(col) }, uBloom: { value: v4(...look.bloom) }, uTall: { value: look.tall }, uCropA: { value: order.map(q => q ? v4(q[0], q[2]) : none) }, uCropB: { value: order.map(q => q ? v4(q[1], q[3]) : none) } }
  return RINGS.map((r, i) => new Ring(land, r, i, u => mat(GRASS_V, DAB_F, { ...LAY, uniforms: { ...uniforms, ...u } })))
}

// ---------------------------------------------------------------- вода: горизонтальные мазки, каждый берёт цвет из отражения
const WAVE_V = LAND + DAB_V + PICK + /* glsl */`uniform sampler2D uMirror; uniform vec3 uDeep;
void main() {
  vec2 w; uvec3 s; float e = spot(w, s); vec4 H = relief(w); vec3 A = vec3(w.x, uWater + .03, w.y); float d = distance(A, uEye), g = ring(d, e), sink = uWater - H.x; if (g < .02 || sink < .02) { none(); return; }
  vec3 q = f3(rnd3(s)), p = f3(rnd3(s)), E = normalize(uEye - A), X = normalize(vec3(E.z + .12 * (p.x - .5), 0., -E.x + .12 * (p.y - .5))); float S = uRing.x, ph = uTime * (.35 + .4 * q.x) + q.y * 6.28; A += X * sin(ph) * .16 * S; float life = .55 + .45 * sin(ph * .7 + q.z * 6.28);
  vec4 C = projectionMatrix * viewMatrix * vec4(A, 1.); vec2 u = C.xy / C.w * .5 + .5; u.y += (q.z - .5) * .035 + .006 * sin(ph); u.x += (q.x - .5) * .01; vec3 r = textureLod(uMirror, clamp(u, .004, .996), 0.).rgb; float f = mix(.42, .95, pow(1. - sat(E.y), 3.)); vec3 c = mix(uDeep * (.8 + .4 * p.z), r * (.90 + .16 * p.z), f) + vec3(.05, .05, .045) * step(.90, q.y);
  put(corner, A, X, vec3(0., 1., 0.), (.34 + .42 * q.x) * S * g * (.6 + .4 * life), (.045 + .05 * q.y) * S * g * life, .12, .03, p.x, vec3(0.)); vC = vec4(c, 0.); }`
export function ripples (land, G, water) {
  const only = (x, z, s) => land.pond.some(([y0, y1, x0, x1]) => x < x1 && x + s > x0 && -z > y0 && -z - s < y1)
  return [[8, 8, 0.8, 0, 34], [16, 3.2, 1.2, 34, 66], [32, 0.95, 2.1, 66, 120], [64, 0.26, 4, 120, 260]].map((r, i) => new Ring(land, r, i, u => mat(WAVE_V, DAB_F, { ...LAY, uniforms: { ...G, ...water, ...u } }), only))
}

// ---------------------------------------------------------------- листва: мазки вокруг тёмной сердцевины. Вдали их меньше, но они крупнее
const TREES = 100
const LEAF_V = DAB_V + /* glsl */`in vec2 corner; uniform highp usampler2D uLeaves; uniform vec4 uAt[${TREES}], uTurn[${TREES}], uLeaf; uniform vec3 uDark, uMid, uTop; uniform float uTopK; uniform int uPer, uAll;
vec4 sb(uint v) { return vec4(ivec4(int(v << 24), int(v << 16), int(v << 8), int(v)) >> 24) / 127.; }
void main() {
  int t = gl_InstanceID / uPer, i = gl_InstanceID - t * uPer; vec4 at = uAt[t], tn = uTurn[t]; float left = tn.z * float(uAll) - float(i); if (left <= 0.) { none(); return; } float g = min(1., left / (tn.z * float(uAll) * .12)); uvec4 L = texelFetch(uLeaves, ivec2(i & 255, i >> 8), 0); vec2 a = unpackSnorm2x16(L.x), b = unpackSnorm2x16(L.y); mat3 M = mat3(tn.x, 0., -tn.y, 0., 1., 0., tn.y, 0., tn.x);
  vec3 C = vec3(a, b.x) * uLeaf.x, A = M * C * at.w + at.xyz, N = normalize(M * sb(L.w).xyz), r = h13(float(i) * 1.37 + tn.w * 77.); vec3 X = normalize(normalize(M * sb(L.z).xyz) + vec3(r.x - .5, -uLeaf.w, r.y - .5)); float big = 1. / sqrt(tn.z), ao = b.y;
  float vis = sunAt(A + N * (.35 + .12 * big)) * cloud(A.xz); A += vec3(.6, .1, .8) * sin(uTime * 1.2 + A.x * .5 + A.z * .4) * .04 * sat((A.y - at.y) * .2); float up = sat(N.y * .5 + .5) * ao; vec3 c = mix(uDark, uMid, smoothstep(.15, .7, up + .3 * (r.z - .5))); c = mix(c, uTop, step(1. - uTopK, r.y) * smoothstep(.0, .5, up) * (.45 + .55 * up)); c *= .86 + .28 * tn.w;
  put(corner, A, X, N, uLeaf.y * (.7 + .6 * r.z) * big * g, uLeaf.z * (.7 + .6 * r.x) * big * g, .62, .10 * big, r.x, vec3(0.)); vC = vec4(paint(c, normalize(N + vec3(0., .35, 0.) + uSun * .25), vis, .30 + .70 * ao, r.xz, A), 0.); }`
const SHAPE = { oak: [0.30, 0.112, 0.25], apple: [0.215, 0.097, 0.3], willow: [0.42, 0.105, 1.3], birch: [0.40, 0.12, 0.9] }      // мазок листвы: полдлины, полширины, насколько свисает

export class Crowns {
  constructor (pk, name, list, look) {
    const k = name.replace(/\d/, ''); const I = pk.head.kinds[name]; const n = this.n = I.n; const h = Math.ceil(n / 256); const w = a => { const x = pk.arr(`${name}.${a}`); return new Uint32Array(x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)) }; const c = w('lc'); const u = w('lu'); const m = w('ln'); const o = new Uint32Array(256 * h * 4); for (let i = 0; i < n; i++) { o[i * 4] = c[i * 2]; o[i * 4 + 1] = c[i * 2 + 1]; o[i * 4 + 2] = u[i]; o[i * 4 + 3] = m[i] }
    const t = new T.DataTexture(o, 256, h, T.RGBAIntegerFormat, T.UnsignedIntType); t.internalFormat = 'RGBA32UI'; t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; const s = SHAPE[k]; const L = look.leaves[k]; const r = rng(name.length + n)
    this.u = { uLeaves: { value: t }, uLeaf: { value: new T.Vector4(I.ps, s[0], s[1], s[2]) }, uDark: { value: col(L[0]) }, uMid: { value: col(L[1]) }, uTop: { value: col(L[2]) }, uTopK: { value: L[3] }, uAll: { value: n } }
    this.list = list.map(([x, y, z, sc, rz]) => ({ p: V(x, z, -y), s: sc, c: Math.cos(rz), n: Math.sin(rz), seed: r(), ball: new T.Sphere(V(x, z + I.oval[1] * sc, -y), Math.hypot(I.oval[3], I.oval[4]) * sc * 1.15) })); this.draws = Array.from({ length: 6 }, (_, j) => this.batch(Math.ceil(n / 2 ** j), u => mat(LEAF_V, DAB_F, { ...LAY, uniforms: u }), 22))
  }
  batch (per, material, order) { const u = { ...this.u, uPer: { value: per }, uAt: { value: Array.from({ length: TREES }, () => new T.Vector4()) }, uTurn: { value: Array.from({ length: TREES }, () => new T.Vector4()) } }; const m = still(bare(0), material(u), order); return { u, m, per, n: 0 } }
  push (b, t, f) { if (b.n >= TREES) return; b.u.uAt.value[b.n].set(t.p.x, t.p.y, t.p.z, t.s); b.u.uTurn.value[b.n++].set(t.c, t.n, f, t.seed) }
  done (b) { b.m.geometry.instanceCount = b.n * b.per; b.m.visible = b.n > 0 }
  pick (eye, frustum, lush) { for (const b of this.draws) b.n = 0; for (const t of this.list) { if (!frustum.intersectsSphere(t.ball)) continue; const d = Math.max(t.ball.center.distanceTo(eye) - t.ball.radius * 0.6, 1); const f = clamp((30 / d) ** 1.6 * lush * Math.min(1, t.s * t.s), 0.02, 1); let j = Math.min(5, Math.floor(-Math.log2(f))); while (j > 0 && this.draws[j].n >= TREES) j--; this.push(this.draws[j], t, f) } for (const b of this.draws) this.done(b) }
  // неподвижный набор всех деревьев: для тени и для отражения
  all (f, material) { const out = []; for (let i = 0; i < this.list.length; i += TREES) { const b = this.batch(Math.ceil(this.n * f), material, 22); for (const t of this.list.slice(i, i + TREES)) this.push(b, t, f); this.done(b); out.push(b.m) } return out }
}
export const leafShade = u => depth(LEAF_V, { uniforms: u, cut: true })
export const leafPaint = (make, u) => make(LEAF_V, DAB_F, { ...LAY, uniforms: u })

// ---------------------------------------------------------------- крыши: мазок вместо пучка соломы
const ROOF_V = DAB_V + /* glsl */`in vec2 corner; in vec4 iP, iQ, iS; uniform vec4 uBox; uniform float uThick; uniform vec3 uStraw[16];
void main() { vec4 q = normalize(iQ); vec3 X = rot(q, vec3(1., 0., 0.)), N = rot(q, vec3(0., 0., 1.)), A = iP.xyz * uBox.w + uBox.xyz, r = vec3(h13(iP.x * 713. + iP.z * 191. + iS.w * 7.).x, iS.zw); int t = int(iS.y * 255. / 60. + .5) * 4; float vis = sunAt(A + N * .30) * cloud(A.xz);
  vec3 a = mix(uStraw[t], uStraw[t + 1], r.x); a = mix(a, uStraw[t + 2], step(.84, r.y)); a = mix(a, uStraw[t + 3], step(.90, r.z) * .6); vC = vec4(paint(a * 1.12, normalize(N + X * .1), vis, .35 + .65 * iS.x, r.yz, A), 0.); put(corner, A + X * .16, X, N, .36 * uThick * (.8 + .5 * r.z), .068 * uThick * (.8 + .5 * r.x), 0., .02 + .10 * r.x, r.y, vec3(0.)); }`
const STRAW = ['#cfa25f', '#a9834f', '#e6c587', '#9d9186', '#ecc96f', '#cda14e', '#fbe7a8', '#c79f62', '#a2917a', '#82725f', '#c2ae8c', '#6d6660', '#8d9150', '#6c7341', '#b7ab68', '#5d6142'].map(col)      // обычная, свежая, старая, замшелая
export function roof (pk, key, o) {
  const I = (k, n) => pk.at(`${key}.${k}`, T.InstancedBufferAttribute, n); const g = inst({ iP: I('sp'), iQ: I('sq'), iS: I('ss') }, o.straw.n); const m = o.straw.mid.map((v, i) => v + o.at[i]); const u = { uBox: { value: new T.Vector4(...m, o.straw.half) }, uThick: { value: 1 }, uStraw: { value: STRAW } }
  g.boundingSphere = new T.Sphere(V(...m), o.straw.half * 1.5); const q = new T.Mesh(g, mat(ROOF_V, DAB_F, { ...LAY, uniforms: u })); q.matrixAutoUpdate = false; q.renderOrder = 20; const c = V(...m); const all = o.straw.n
  return { m: q, pick (eye, lush) { const f = clamp((30 / Math.max(c.distanceTo(eye) - o.straw.half * 0.7, 1)) ** 1.25 * lush, 0.03, 0.8 * lush); g.instanceCount = Math.ceil(all * f); u.uThick.value = 0.9 / Math.sqrt(f) } }
}

// ---------------------------------------------------------------- отдельные мазки со своими местами: плетни, дальний лес
const SET_V = DAB_V + /* glsl */`in vec2 corner; in vec4 iP, iD, iN, iC; uniform float uFace, uRoot;
void main() { vec3 A = iP.xyz, X = normalize(iD.xyz), N = normalize(iN.xyz), r = h13(iP.w * 531.7 + A.x); float vis = sunAt(A + N * .25 + vec3(0., .1, 0.)) * cloud(A.xz); vec3 n = uFace > .8 ? normalize(vec3(0., .75, 0.) + uSun * .75) : dot(N, uEye - A) < 0. ? -N : N; vC = vec4(paint(iC.rgb * 1.10, n, vis, iC.a, mix(vec2(.5), r.xy, .75), A), uRoot); put(corner, A, X, N, iD.w, iN.w, uFace, .02 + .08 * r.z, r.z, vec3(0.)); }`
export const setMat = (face, root) => mat(SET_V, DAB_F, { ...LAY, uniforms: { uFace: { value: face }, uRoot: { value: root } } })
export const setShade = face => depth(SET_V, { uniforms: { uFace: { value: face }, uRoot: { value: 0 } }, cut: true })

// ---------------------------------------------------------------- небо: сначала гладкое, поверх него широкие мазки того же неба
export const SKY = /* glsl */`
vec3 heaven(vec3 d) {
  float el = d.y, az = atan(d.x, -d.z); float s = sat(dot(normalize(d.xz), normalize(uSun.xz)) * .5 + .5); vec3 low = mix(vec3(.86, .72, .66), vec3(1.45, .90, .38), pow(s, 1.5)), mid = mix(vec3(.30, .56, .72), vec3(.78, .82, .62), pow(s, 2.2)), top = vec3(.09, .29, .54);
  vec3 c = mix(low, mid, smoothstep(.0, .13, el)); c = mix(c, top, smoothstep(.09, .60, el)); c += vec3(1., .62, .24) * pow(sat(dot(d, uSun)), 9.) * .55;
  // кучевые облака у горизонта, свет слева и сверху
  vec2 p = vec2(az * 3.1 + 1.7, el * 8.5); float big = fbm(p + 4.2), den = big + .16 * (fbm(p * 3.1) - .5) - .565 + .16 * smoothstep(.02, .09, el) - .34 * smoothstep(.17, .34, el); float m = smoothstep(.0, .055, den);
  vec2 q = p + vec2(-.16, .20); float lit = sat(.5 + 3.4 * (big + .16 * (fbm(p * 3.1) - .5) - fbm(q + 4.2) - .16 * (fbm(q * 3.1) - .5))); vec3 cl = mix(vec3(.36, .37, .60), mix(vec3(1.25, .98, .82), vec3(1.55, 1.10, .62), s), smoothstep(.20, .80, lit)); c = mix(c, mix(cl, low, smoothstep(.09, .0, el) * .75), m * .94);
  // высокие перистые
  vec2 h = d.xz / (el + .10); float w = smoothstep(.50, .80, fbm(vec2(h.x * .55 + h.y * .2, h.y * 1.5))) * smoothstep(.16, .40, el); return mix(c, vec3(.98, .86, .76), w * .55); }
`
const SKY_V = SKY + DAB_V + /* glsl */`in vec2 corner; in vec4 iA;
void main() { float az = iA.x, el = iA.y; vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)), X = vec3(cos(az), 0., sin(az)), Y = cross(X, d); float a = (iA.z - .5) * .7; vec3 r = h13(iA.z * 917.); vec3 u = X * cos(a) + Y * sin(a), v = Y * cos(a) - X * sin(a); vec3 q = d + u * (corner.x * iA.w) + v * (corner.y * iA.w * .27);
  gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(q, 1.); gl_Position.z = gl_Position.w * .99999; float k = floor(r.x * 16.); vUv = (vec2(mod(k, 4.), floor(k / 4.)) + mix(vec2(.012), vec2(.988), corner * .5 + .5)) * .25; vT = .5; vec3 c = heaven(normalize(d)); c *= .95 + .10 * r.y; c *= mix(vec3(1.04, 1., .95), vec3(.95, 1., 1.06), r.z); vC = vec4(toS(curve(c)), 0.); }`
export function sky () {
  const r = rng(7); const a = []; for (const [n, e0, e1, w0, w1] of [[1400, 0, 1.5, 0.16, 0.26], [5200, -0.05, 0.75, 0.075, 0.12], [7600, -0.05, 0.36, 0.04, 0.07]]) for (let i = 0; i < n; i++) a.push(r() * 6.2832, e0 + (e1 - e0) * r(), r(), w0 + (w1 - w0) * r())
  return still(inst({ iA: new T.InstancedBufferAttribute(new Float32Array(a), 4) }, a.length / 4), mat(SKY_V, DAB_F, { ...LAY, depthWrite: false }), 71)
}

// ---------------------------------------------------------------- дым: мазки поднимаются от трубы и тают
const SMOKE_V = DAB_V + /* glsl */`in vec2 corner; in vec4 iP; out float vFade;
void main() { vec3 r = h13(iP.w * 917.), z = h13(iP.w * 313. + 5.); float t = fract(r.x + uTime * (.030 + .010 * r.y)), w = .15 + 1.5 * t; vec3 A = iP.xyz + vec3(6.5 * t * t + (z.x - .5) * w + .5 * sin(uTime * .4 + t * 5.), .2 + 7.5 * t - 1.6 * t * t, 1.4 * t * t + (z.y - .5) * w), X = normalize(vec3(.35 + 1.3 * t, 1. - .55 * t, .2)); vFade = smoothstep(0., .10, t) * (1. - t) * (1. - t);
  float vis = cloud(A.xz); vC = vec4(paint(vec3(.70, .62, .66) * 1.1, normalize(vec3(0., .75, 0.) + uSun * .75), vis, 1., mix(vec2(.5), z.yz, .7), A), .1); put(corner, A, X, vec3(0., .4, .9), .35 + 1.05 * t, .11 + .42 * t, .95, 0., z.z, vec3(0.)); }`
const SMOKE_F = DAB_F.replace('in float vT;', 'in float vT; in float vFade;').replace('smoothstep(.22, .62, b.r)', 'smoothstep(.22, .9, b.r) * .52 * vFade')
export function smoke (list) { const r = rng(3); const a = []; for (const [x, y, z] of list) for (let i = 0; i < 60; i++) a.push(x, z, -y, r()); return still(inst({ iP: new T.InstancedBufferAttribute(new Float32Array(a), 4) }, a.length / 4), mat(SMOKE_V, SMOKE_F, { transparent: true, depthWrite: false }), 90) }

// ---------------------------------------------------------------- пятна облачных теней: мягкий узор, который повторяется без шва
export function fluff (n = 256) {
  const r = rng(12); const out = new Float32Array(n * n); for (const [c, a] of [[4, 1], [8, 0.55], [16, 0.3], [32, 0.14]]) { const g = Float32Array.from({ length: c * c }, r); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / n * c; const v = j / n * c; const p = Math.floor(u); const q = Math.floor(v); let s = u - p; let t = v - q; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t); const w = (x, y) => g[(y % c) * c + x % c]; out[j * n + i] += a * ((w(p, q) * (1 - s) + w(p + 1, q) * s) * (1 - t) + (w(p, q + 1) * (1 - s) + w(p + 1, q + 1) * s) * t) } }
  const o = new Uint8Array(n * n * 4); let lo = 1e9; let hi = -1e9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v) } for (let i = 0; i < n * n; i++) o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = o[i * 4 + 3] = (out[i] - lo) / (hi - lo) * 255; return data(o, n, n, { filter: T.LinearFilter, wrap: T.RepeatWrapping })
}

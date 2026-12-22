// Трава и хлеба. Каждая травинка: своя полоска, место и вид считает видеокарта. Рядом густо, дальше реже и шире.
import * as T from 'three'
import { material } from './light.js'
import { data } from './load.js'
import { CX, CY, ZONE, BALD, ZONE_GLSL } from './land.js'

const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
// цвет по виду: четыре оттенка и верхушка
const COLORS = [
  ['#5d7f2a', '#749436', '#8ea143', '#4c7030', '#a7b356'], ['#cb9029', '#d59e36', '#bb8127', '#dda944', '#e2af4c'], ['#b9b56a', '#cfc67c', '#bab66a', '#a3a75c', '#e2d89a'], ['#3f6b33', '#4f7f3b', '#44703a', '#345c2e', '#4a7638'],
  ['#5d7f2a', '#749436', '#8ea143', '#4c7030', '#a7b356'], ['#3f6b33', '#4f7f3b', '#44703a', '#345c2e', '#4a7638'], ['#7f9448', '#7f9448', '#879a50', '#748a40', '#f3dcd2'], ['#8b8455', '#9e9059', '#8e8551', '#6f7043', '#c2ad6e']]

const VERT = ZONE_GLSL + /* glsl */`
in vec3 position; in vec4 iB; out vec3 vC;
uniform sampler2D uHn, uHm, uCn, uCm, uTuft; uniform vec4 uG, uB; uniform vec3 uCol[40];
const float HK[8] = float[8](.24, 1.35, .80, 1.35, .30, .42, .50, .27); const float BK[8] = float[8](.55, .13, .16, .25, .60, .70, .30, .60); const float WK[8] = float[8](.0058, .0060, .0058, .020, .012, .022, .009, .0055); const float RK[8] = float[8](.35, .55, .35, .35, .35, .35, .35, .35);
uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
#ifdef HLIN
float hAt(sampler2D s, vec2 b, float size, float n) { return textureLod(s, ((b / size + .5) * (n - 1.) + .5) / n, 0.).r; }
#else
float hAt(sampler2D s, vec2 b, float size, float n) { vec2 u = clamp((b / size + .5) * (n - 1.), 0., n - 1.001); ivec2 i = ivec2(u); u -= vec2(i); return mix(mix(texelFetch(s, i, 0).r, texelFetch(s, i + ivec2(1, 0), 0).r, u.x), mix(texelFetch(s, i + ivec2(0, 1), 0).r, texelFetch(s, i + ivec2(1, 1), 0).r, u.x), u.y); }
#endif
void main() {
  vC = vec3(0.); gl_Position = vec4(2., 2., 2., 1.);
  int cells = int(iB.z), K = int(iB.w), nn = cells * cells, id = gl_InstanceID % (nn * K), k = id / nn, c = id - k * nn; ivec2 cell = ivec2(iB.xy) + ivec2(c % cells, c / cells);
  uvec3 h0 = pcg(uvec3(uvec2(cell + 40000), uint(k))); vec3 r0 = vec3(h0) * 2.3283064e-10; vec2 p = vec2(cell) + r0.xy, b = vec2(p.x - ${CX}., -p.y - ${CY}.); float en = max(abs(b.x), abs(b.y)); bool nr = en < 63.4; if (en > 223.) return;
  vec4 cv = nr ? texelFetch(uCn, ivec2((b / 128. + .5) * 1024.), 0) : texelFetch(uCm, ivec2((b / 448. + .5) * 512. + (r0.yx - .5) * .9), 0);
  int kind = int(cv.g * 10.2 + .5); float zone = uZone.w * step(distance(p, uZone.xy), uZone.z * (.90 + .1 * r0.x)); if (zone > .5 && kind > 0) { kind = 0; cv.r = .8; cv.b = r0.x * .5 + .25; } else if (zone > .5 && en > 40.) cv.r = max(cv.r, .75); if (uZone.w > .5 && en < 60. && bald(p) > .3) { kind = 0; cv.r = .8; cv.b = r0.x * .5 + .25; }
  if (r0.z > min(cv.r * 5., 1.)) return;
  float y = nr ? hAt(uHn, b, 128., 257.) : hAt(uHm, b, 832., 417.); vec3 O = vec3(p.x, y, p.y); float d = distance(O, uEye), crop = kind > 0 ? 1. : 0.;
  float D = uG.x * pow(min(1., uG.y / d), uG.z), f = clamp(D - float(k), 0., 1.) * (1. - smoothstep(uG.w * .75, uG.w, d)); if (f <= 0. || (kind > 3 && d > 70.)) return;
  vec3 r1 = vec3(pcg(h0)) * 2.3283064e-10; float sc = kind == 0 ? (.65 + .9 * cv.b) * mix(.75, 1.3, r1.y) * mix(.72, 1., smoothstep(.02, .35, cv.r)) : mix(.85, 1.15, r1.y); if (kind == 0 && r1.x > .78 - .4 * step(cv.b, .42)) kind = 7;
  float wild = kind == 0 || kind == 7 ? 1. : 0., cl = smoothstep(.34, .68, textureLod(uWear, p * .10, 3.).g);      // кочки: где выше и светлее, где ниже и темнее
  float H = HK[kind], bend = BK[kind]; if (kind == 0 && r1.z > .8) { H = .42; bend = .45; } H *= sc * mix(.35, 1., f) * (wild > .5 ? mix(1.66, 2.15, smoothstep(6., 36., d)) * mix(.70, 1.22, cl) : 1.);
  int bl = int(position.x); vec4 a = texelFetch(uTuft, ivec2(bl, int(r1.z * 63.9)), 0); float t = position.y, cr = kind > 0 && kind < 3 ? 1. : 0.; t = mix(t, t < .34 ? t * 1.5 : t < .67 ? .5 + (t - .3333) * 1.02 : .84 + (t - .6667) * .48, cr * uB.z);
  float hh = H * a.z, bn = bend * a.w * hh, an = a.x + r1.y * 6.283; vec2 dr = vec2(cos(an), sin(an)), ro = vec2(cos(an * 3.), sin(an * 3.)) * (a.y * min(uB.y / sqrt(D), .62)); vec2 sd = vec2(-dr.y, dr.x);
  vec2 toE = normalize(uEye.xz - O.xz + 1e-4); sd = normalize(mix(sd, vec2(-toE.y, toE.x) * (dot(sd, vec2(-toE.y, toE.x)) < 0. ? -1. : 1.), .35 + .45 * smoothstep(8., 45., d)));
  // ветер: порывы идут по выгону, верхушки качаются сильнее
  float gu = sin(dot(p, vec2(.23, .17)) - uTime * 1.15) * .5 + .5, wv = (sin(dot(p, vec2(1.1, .8)) - uTime * 2.3 + r1.x * 2.) * .35 + gu * gu * .9) * uWind; float t2 = t * t; vec2 wi = vec2(.82, .57) * ((wv * .16 + (wild > .5 ? mix(.44, .62, smoothstep(6., 36., d)) * (.35 + .95 * textureLod(uWear, p * .013, 2.).b) : .05)) * t2 * hh);
  vec3 P = O + vec3(ro.x + dr.x * pow(t, 1.8) * bn + wi.x, t * hh - .02, ro.y + dr.y * pow(t, 1.8) * bn + wi.y); float w = WK[kind] * sc * uB.x * (cr > .5 ? .62 : 1.) * mix(.4, 1., f) * (1. - pow(t, 1.6) * .92); w += cr * uB.z * WK[kind] * uB.x * (t > .8 && t < .9 ? 1.9 : 0.);
  w = max(w, uPx * d * uB.w * (1. - t * .85)); P.xz += sd * (w * position.z); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
  // цвет
  float tone1 = textureLod(uWear, p * .083, 1.).r; float r = mix(r1.z, clamp(tone1 * 1.5 - .25 + (r1.z - .5) * .5, 0., .999), kind == 0 ? .35 + .4 * smoothstep(6., 40., d) : 0.) * 3.; int j = min(int(r), 2), q = kind * 5; vec3 col = mix(uCol[q + j], uCol[q + j + 1], r - float(j)); vec2 pw = p * .021; if (kind == 0) col = mix(col, vec3(.397, .327, .084), smoothstep(.54, .76, textureLod(uWear, pw, 2.).b) * .55);
  col = mix(col, uCol[q + 4], smoothstep(.55, 1., t) * (kind == 6 ? 1. : wild > .5 ? .55 : .9)); if (cr < .5) col = pow(col, vec3(1.13, 1.12, 1.24)) * vec3(.96, 1.02, .96) * mix(.78, 1.42, smoothstep(5., 40., d)) * mix(vec3(.95, 1.04, 1.50), vec3(1., 1., 1.18), smoothstep(8., 40., d)) * (wild > .5 ? mix(vec3(.66, .76, .62), vec3(1.10, 1.09, 1.), cl) : vec3(1.)); float afar = smoothstep(10., 70., d); col = mix(vec3(.0116, .0152, .0052), col, mix(1. - RK[kind] * (1. - .6 * afar), 1., smoothstep(0., .5, t)));
  vec3 tg = normalize(vec3(dr.x * bn * 1.6 * t, hh, dr.y * bn * 1.6 * t)), N = normalize(cross(vec3(sd.x, 0., sd.y), tg)); N = normalize(N + vec3(0., .35, 0.) * (.3 + t));
  float nl = abs(dot(N, uSunDir)); nl = cr < .5 ? mix(nl, .62, .25 + .40 * afar) : mix(nl, .74, .3 + .6 * afar); float deep = mix(smoothstep(.0, mix(.95, .72, wild), t), 1., cr * afar * .30), vis = sunAt(P + vec3(0., .06, 0.)) * mix(mix(.07, .34, afar), 1., deep * deep), oc = mix(mix(.16, .46, afar), 1., deep) * mix(1., .90, crop);
  vec3 E = uSunCol * (vis * (nl * .5 + .10)) + (max(skyLight(N), 0.) + max(skyLight(-N), 0.)) * (.5 * oc); vec3 V = normalize(uEye - P), Hf = normalize(V + uSunDir); float g = pow(abs(dot(N, Hf)), 14.) * .03 * vis;
  vC = air(tone(col * E / PI + uSunCol * g), P);
}`
const FRAG = 'in vec3 vC; out vec4 o; void main() { o = vec4(vC, 1.); }'

function tuftTable () {
  let s = 777; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }; const a = new Float32Array(26 * 64 * 4)
  for (let i = 0; i < 26 * 64; i++) { a[i * 4] = rnd() * 6.2832; a[i * 4 + 1] = Math.sqrt(rnd()); a[i * 4 + 2] = 0.55 + 0.6 * rnd(); a[i * 4 + 3] = 0.3 + 0.9 * rnd() } return data(a, 26, 64, T.RGBAFormat, T.FloatType)
}

function blades (n, seg) {
  const p = []; const x = []
  for (let i = 0; i < n; i++) { const b = p.length / 3; for (let s = 0; s < seg; s++) p.push(i, s / seg, -1, i, s / seg, 1); p.push(i, 1, 0); for (let s = 0; s < seg - 1; s++) x.push(b + s * 2, b + s * 2 + 1, b + s * 2 + 2, b + s * 2 + 1, b + s * 2 + 3, b + s * 2 + 2); x.push(b + seg * 2 - 2, b + seg * 2 - 1, b + seg * 2) }
  return { p: new T.BufferAttribute(new Float32Array(p), 3), i: new T.BufferAttribute(new Uint16Array(x), 1) }
}

// Ступени: размер клетки, с какого расстояния, отрезков в травинке. Клетка целиком рисуется с одной густотой.
const STEPS = [[4, 0, 3], [4, 4, 2], [8, 8, 2], [8, 11.5, 2], [16, 16, 1], [16, 24, 1], [16, 36, 1], [16, 54, 1], [16, 80, 1], [16, 115, 1]]
const TOP = 16; const MAXB = 220

export class Grass {
  constructor (pk, land, linear) {
    this.land = land; this.group = new T.Group(); const c = pk.arr('cover_near'); const m = pk.arr('cover_mid')
    this.uniforms = { ...land.textures(linear), uCn: { value: data(c, 1024, 1024, T.RGBAFormat, T.UnsignedByteType) }, uCm: { value: data(m, 512, 512, T.RGBAFormat, T.UnsignedByteType) }, uTuft: { value: tuftTable() }, uCol: { value: COLORS.flat().map(h => new T.Vector3(...lin(h))) }, uG: { value: new T.Vector4() }, uZone: ZONE, uBald: BALD }
    this.defines = linear ? { HLIN: 1 } : {}
    // где вообще что-то растёт: крупная сетка, чтобы не рисовать пустое
    const n = 112; this.gn = n; this.any = new Uint8Array(n * n)
    for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) if (m[(j * 512 + i) * 4] > 6) { const X = Math.floor((i + 0.5) / 512 * n); const Y = Math.floor((j + 0.5) / 512 * n); this.any[Y * n + X] = 1 }
    this.levels = []; this.box = new T.Box3(); this.count = 0
  }

  // d0: сколько пучков на квадратный метр вблизи, from: с какого расстояния редеет, pow: как быстро, far: где кончается, blades: травинок в пучке
  set ({ d0, from, pow, far, blades: B, segs, wide, spread, px }) {
    for (const l of this.levels) { this.group.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.dispose() } this.levels = []; this.far = far; this.uniforms.uG.value.set(d0, from, pow, far)
    for (const [S, dist, seg0] of STEPS) {
      if (dist >= far) break; const D = d0 * Math.min(1, from / Math.max(dist, .1)) ** pow; const K = Math.ceil(D); const N = K * S * S; const seg = seg0 + (dist < 24 ? segs : 0); const b = blades(B, seg); const g = new T.InstancedBufferGeometry(); g.setAttribute('position', b.p); g.setIndex(b.i)
      const a = new T.InstancedBufferAttribute(new Float32Array(MAXB * 4), 4, false, N); g.setAttribute('iB', a); g.instanceCount = 0
      const mat = material(VERT, FRAG, { uniforms: { ...this.uniforms, uB: { value: new T.Vector4(wide, spread, seg > 2 ? 1 : 0, px) } }, defines: this.defines }); const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 40; mesh.userData.noShadow = true; this.group.add(mesh); this.levels.push({ S, dist, K, N, a, mesh, n: 0, tris: b.i.count / 3 })
    }
  }

  full (x, z, S) { const n = this.gn; const i0 = Math.floor((x - CX + 224) / 4); const j1 = Math.ceil((-z - CY + 224) / 4); const k = S / 4; for (let j = j1 - k - 1; j <= j1; j++) for (let i = i0; i <= i0 + k; i++) if (i >= 0 && j >= 0 && i < n && j < n && this.any[j * n + i]) return true; return ZONE.value.w > 0 }

  visit (x, z, S) {
    const h = this.land.height(x + S / 2, z + S / 2); const rise = Math.min(S * 0.3, 5); this.box.min.set(x - .4, h - rise, z - .4); this.box.max.set(x + S + .4, h + rise + 1.6, z + S + .4); const d = this.box.distanceToPoint(this.eye); if (d > this.far || !this.fr.intersectsBox(this.box) || !this.full(x, z, S)) return
    if (S > 4 && d < S) { const s = S / 2; this.visit(x, z, s); this.visit(x + s, z, s); this.visit(x, z + s, s); this.visit(x + s, z + s, s); return }
    let L = null; for (const l of this.levels) if (l.S === S && l.dist <= d) L = l; if (L && L.n < MAXB) L.a.setXYZW(L.n++, x, z, S, L.K)
  }

  update (eye, frustum) {
    this.eye = eye; this.fr = frustum; for (const l of this.levels) l.n = 0; const R = Math.ceil(this.far / TOP); const x = Math.floor(eye.x / TOP); const z = Math.floor(eye.z / TOP); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) this.visit((x + i) * TOP, (z + j) * TOP, TOP)
    this.count = 0; for (const l of this.levels) { l.mesh.visible = l.n > 0; l.mesh.geometry.instanceCount = l.n * l.N; l.a.needsUpdate = true; this.count += l.n * l.N * l.tris }
  }
}

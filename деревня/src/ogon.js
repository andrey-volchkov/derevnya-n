// Живой огонь для страниц: костёр, фонарь, печь. Свет от него считает краска (fires в core.js), здесь само пламя и сияние вокруг, в снегу и тумане оно видно сильнее.
//   const fire = new Fires(scene); fire.set(0, { at: [x, y, z], power: 6, flame: 1, halo: 2.4, color: [1, .42, .12] })      // метры карты, z сама по себе; flame: рост пламени, 0 без него; halo: радиус сияния
//   lamp: [dx, dy, dz], насколько свет вынесен из пламени: печь светит из устья в избу, а горит в глубине
//   fire.step(t)      // каждый кадр: огонь дрожит
import { DAB_F, DAB_V, LAY, T, U, mat, quads, still } from './core.js'

const MOST = 4; const DABS = 70
const FLAME_V = DAB_V + /* glsl */`uniform vec4 uFlame[${MOST}];
void main() { int i = dabId(), f = i / ${DABS}, j = i % ${DABS}; vec4 F = uFlame[f]; if (F.w <= 0.) { none(); return; } vec3 r = h13(float(i) * 1.37 + 3.1), z = h13(float(i) * .73 + 9.7); bool spark = j > ${DABS - 12}; float s = F.w, pace = spark ? .34 + .25 * r.y : .95 + .6 * r.y, t = fract(r.x + uTime * pace), life = floor(r.x + uTime * pace); z = h13(z.x * 91. + life * 3.7);
  float a = z.x * 6.2832, q = sqrt(z.y) * .34 * (1. - .82 * t), sway = sin(uTime * 5. + float(f) * 2. + t * 5.) * .07 * t; vec3 A = F.xyz + s * vec3(cos(a) * q + sway, t * (.55 + .55 * z.z * (1. - z.y)), sin(a) * q + sway * .5); float len = s * .20 * (1. - .5 * t) * (.7 + .6 * z.z), wid = s * .085 * (1. - .7 * t) * (.8 + .4 * r.z); vec3 c = mix(mix(vec3(1., .93, .60), vec3(1., .62, .16), smoothstep(.0, .36, t + .3 * (z.y - .5))), vec3(.80, .17, .03), smoothstep(.40, .95, t));
  if (spark) { A = F.xyz + s * vec3((z.x - .5) * 1.5 * t + sway * 4. + t * t * .5, .2 + t * 2.6, (z.y - .5) * 1.5 * t); len = .020 * sqrt(s); wid = .008 * sqrt(s); c = mix(vec3(1., .70, .26), vec3(.8, .22, .05), t); if (t > .8 * z.z + .2 || r.z > .7) { none(); return; } }
  vC = vec4(c, .06); put(dabCorner(), A, normalize(vec3(cos(a) * -.5 * (1. - t) + sway * 3., 1., sin(a) * -.5 * (1. - t))), vec3(0., 0., 1.), len, wid, 1., .02, r.z, vec3(0.)); }`
// сияние: прозрачный круг, повёрнутый к зрителю. Столбы и жерди перед ним остаются тёмными
const HALO_V = /* glsl */`uniform vec4 uHalo[${MOST}]; uniform vec3 uTone[${MOST}]; out vec2 vQ; flat out vec3 vT; void main() { int f = gl_VertexID >> 2, k = gl_VertexID & 3; vec4 H = uHalo[f]; if (H.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); vQ = vec2(0.); vT = vec3(0.); return; } vQ = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); vec3 E = normalize(uEye - H.xyz), X = normalize(cross(vec3(0., 1., 0.), E)), Y = cross(E, X), P = H.xyz + (X * vQ.x + Y * vQ.y) * H.w; vT = uTone[f]; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); vec4 near = projectionMatrix * viewMatrix * vec4(P + E * min(.5, distance(uEye, H.xyz) * .3), 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const HALO_F = /* glsl */`in vec2 vQ; flat in vec3 vT; out vec4 o; void main() { float d = length(vQ); if (d > 1.) discard; float k = texture(uDaub, vQ * .35 + uTime * .006).g; float a = pow(1. - d, 2.2) * (.82 + .36 * k) + .55 * exp(-d * d * 90.); o = vec4(vT * a, 0.); }`

// мороз на стекле: папоротники растут от рамы к середине, там протаяло. Свет из избы его греет, снаружи он синий
const FROST_V = 'in vec3 position; in vec2 uv; uniform vec2 uSize; out vec2 vQ, vU; out vec3 vP; void main() { vP = position; vU = uv; vQ = (uv - .5) * uSize; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
const FROST_F = /* glsl */`uniform vec2 uSize; uniform vec4 uThaw; uniform float uGrow; uniform sampler2D uFern; in vec2 vQ, vU; in vec3 vP; out vec4 o;
void main() { vec2 q = vQ, h = uSize * .5; vec4 F = texture(uFern, vU); float edge = min(h.x - abs(q.x), h.y - abs(q.y)), n = fbm(q * 7. + 3.), t = length((q - uThaw.xy) / uThaw.zw) + (n - .5) * .7 + uGrow; float ice = smoothstep(.75, 1.7, t), leaf = F.r * smoothstep(.55, 1.05, t); float a = max(leaf, ice * (.30 + .45 * F.g)); a = max(a, .85 * smoothstep(.07, .0, edge + (n - .5) * .07)); vec3 k = texture(uDaub, q * 1.6).rgb;
  vec3 L = uSkyC * 2.6 + uLowC; if (uFires > 0) { vec4 G = uFireP[0]; vec3 l = G.xyz - vP; L += uFireC[0] * G.w * .34 / (dot(l, l) + 1.) * (.4 + .6 * F.r); } vec3 c = toS(curve(vec3(.80, .88, .98) * L * (.70 + .50 * F.r) * (.85 + .3 * k.r))); if (a < .10) discard; o = vec4(c, sat(a)); }`
function ferns (w, h, seed = 5) {
  const W = 640; const H = Math.round(W * h / w); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.lineCap = 'round'; g.strokeStyle = '#fff'; let s = seed; const r = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647
  const grow = (x, y, a, len, wide, deep) => { const n = Math.max(5, Math.round(len / (deep ? 7 : 11))); const bend = (r() - 0.5) * 1.1 / n; for (let i = 0; i < n; i++) { const k = i / n; const nx = x + Math.cos(a) * len / n; const ny = y + Math.sin(a) * len / n; g.globalAlpha = (0.95 - 0.5 * k) * (deep > 1 ? 0.75 : 1); g.lineWidth = Math.max(0.8, wide * (1 - 0.75 * k)); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += bend + (r() - 0.5) * 0.06; if (deep < 2) for (const q of [-1, 1]) grow(x, y, a + q * (0.85 + r() * 0.2), len * (deep ? 0.24 : 0.30) * Math.sin(Math.PI * (0.12 + 0.86 * (1 - k))) * (0.75 + 0.5 * r()), wide * 0.55, deep + 1) } }
  // снизу и из углов гуще: там холоднее всего
  for (let i = 0; i < 9; i++) grow(W * (i + r()) / 9, H + 4, -Math.PI / 2 + (r() - 0.5) * 1.1, H * (0.20 + 0.20 * r()), 5, 0)
  for (let i = 0; i < 6; i++) { grow(-4, H * (i + r()) / 6, (r() - 0.5) * 1.0 - 0.3, W * (0.18 + 0.20 * r()), 4.5, 0); grow(W + 4, H * (i + r()) / 6, Math.PI + (r() - 0.5) * 1.0 + 0.3, W * (0.18 + 0.20 * r()), 4.5, 0) }
  for (let i = 0; i < 5; i++) grow(W * (i + r()) / 5, -4, Math.PI / 2 + (r() - 0.5), H * (0.10 + 0.14 * r()), 4, 0)
  // второй канал: тот же мороз, но размыт
  const f = document.createElement('canvas'); f.width = W / 16; f.height = Math.round(H / 16); f.getContext('2d').drawImage(c, 0, 0, f.width, f.height); const d = document.createElement('canvas'); d.width = W; d.height = H; const e = d.getContext('2d', { willReadFrequently: true }); e.imageSmoothingQuality = 'high'; e.drawImage(f, 0, 0, W, H); const A = g.getImageData(0, 0, W, H); const B = e.getImageData(0, 0, W, H).data; for (let i = 0; i < B.length; i += 4) A.data[i + 1] = B[i]; g.putImageData(A, 0, 0)
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; return t
}
const glassy = u => mat(FROST_V, FROST_F, { uniforms: u, transparent: true, side: T.DoubleSide })
/** для подготовки программы заранее */
export const frosted = () => new T.Mesh(new T.PlaneGeometry(1, 1), glassy({ uSize: { value: new T.Vector2(1, 1) }, uThaw: { value: new T.Vector4(0, 0, 1, 1) }, uGrow: { value: 0 }, uFern: { value: null } }))
/** size: ширина и высота стекла; at: середина; along: куда вдоль стены вправо, если смотреть снаружи; всё в метрах браузера. thaw: где протаяло, середина и полуоси от середины стекла */
export function frost (scene, at, along, [w, h], thaw) {
  const g = new T.BufferGeometry(); const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j]) => [at.x + along.x * i * w / 2, at.y + j * h / 2, at.z + along.z * i * w / 2]); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const leaf = ferns(w, h)
  const u = { uSize: { value: new T.Vector2(w, h) }, uThaw: { value: new T.Vector4(...thaw) }, uGrow: { value: 0 }, uFern: { value: leaf } }; const m = still(g, glassy(u), 85); scene.add(m); return { u, gone () { scene.remove(m); g.dispose(); m.material.dispose(); leaf.dispose() } }
}

export class Fires {
  constructor (scene) {
    this.scene = scene; this.list = Array.from({ length: MOST }, () => ({ power: 0, flame: 0, halo: 0, glow: 0.5, at: [0, 0, 0], color: [1, 0.42, 0.12], calm: 0.1 })); const four = () => ({ value: Array.from({ length: MOST }, () => new T.Vector4(0, 0, 0, 0)) })
    this.flame = four(); this.halo = four(); this.tone = { value: Array.from({ length: MOST }, () => new T.Vector3()) }
    this.meshes = [still(quads(MOST * DABS), mat(FLAME_V, DAB_F, { ...LAY, uniforms: { uFlame: this.flame } }), 65), still(quads(MOST), mat(HALO_V, HALO_F, { uniforms: { uHalo: this.halo, uTone: this.tone }, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }), 89)]
    for (const m of this.meshes) { m.visible = false; scene.add(m) }
  }
  set (i, o) { Object.assign(this.list[i], o) }
  step (t) {
    let n = 0; this.list.forEach((q, i) => {
      const on = q.power > 0.001; if (on) n = i + 1; const shake = 1 + q.calm * (Math.sin(t * 9.1 + i * 3) * 0.5 + Math.sin(t * 15.7 + i * 7) * 0.35 + Math.sin(t * 4.3 + i) * 0.6); const [x, y, z] = q.at; const k = on ? q.power * shake : 0; const [lx, ly, lz] = q.lamp || [0, 0, 0]; U.uFireP.value[i].set(x + lx + 0.05 * q.calm * 10 * Math.sin(t * 6 + i), z + lz + 0.45 * q.flame, -(y + ly), k); U.uFireC.value[i].set(...q.color); U.uFireK.value[i].set(q.soft ?? 0.30, q.reach ? 1 / q.reach ** 2 : 0, ...(q.board || [0, 0]))
      this.flame.value[i].set(x, z, -y, on ? q.flame * Math.min(1, q.lit ?? 1) : 0); this.halo.value[i].set(x, z + 0.4 * q.flame, -y, on ? q.halo : 0); this.tone.value[i].set(...q.color).multiplyScalar(q.glow * shake * Math.min(1, q.lit ?? 1))
    }); U.uFires.value = n; for (const m of this.meshes) m.visible = n > 0
  }
  gone () { U.uFires.value = 0; for (const m of this.meshes) { this.scene.remove(m); m.geometry.index = null; m.geometry.dispose(); m.material.dispose() } }
}

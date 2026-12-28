// Карета наследника, 1837 год: четвёрка галопом, пыль за ней и то, что видно изнутри. Модели и галоп готовит prep/obozy.py (kareta, upryazh, третья походка), ведёт proezd.js.
// Всё считается от времени: в любую секунду известно, где карета и какая за ней пыль, поэтому кадр из середины фильма получается таким же, как в показе.
import { T, U, V, depth, mat, quads, still, table } from './core.js'
import { TEAM_F, TEAM_V } from './obozy.js'
import { roadX } from './pobelka.js'

export const LANE = 0.4; const LONG = 1.0463      // на сколько метров восточнее середины дороги идёт карета; сколько метров дороги в одном метре карты с юга на север
const PAIRS = [[3.75, -0.56, 0], [3.75, 0.56, 0.46], [6.45, -0.56, 0.12], [6.45, 0.56, 0.58]]      // лошади: вперёд от кареты, вбок, доля шага
const COATS = [['#a9a297', '#6f6962'], ['#b3aca0', '#77706a'], ['#9f988c', '#655f59'], ['#aea79c', '#736d66']]      // серые в яблоках: на закате они светлые и видны сквозь пыль
const pack = h => parseInt(h.slice(1), 16)

/** точка на пути кареты: y карты, side вправо по ходу (на запад). Отдаёт место и куда ехать, метры карты */
export function lane (y, side = 0) { const dx = 0.307885 - 2 * 9.789e-5 * y; const l = Math.hypot(dx, 1); const fx = -dx / l; const fy = -1 / l; return { x: roadX(y) + LANE * LONG + fy * side, y: y - fx * side, fx, fy } }
/** насколько карету качает: вверх, вперёд, вбок */
export const sway = t => ({ up: 0.030 * Math.sin(t * 14.7) + 0.018 * Math.sin(t * 9.1 + 1), pitch: 0.010 * Math.sin(t * 7.3 + 0.4) + 0.006 * Math.sin(t * 14.7 + 2), roll: 0.012 * Math.sin(t * 5.1) + 0.007 * Math.sin(t * 11.9 + 1.7) })

export class Kareta {
  constructor (pk, land) {
    const info = pk.head.obozy; this.land = land; this.info = info; const gait = { value: table(pk.arr('gait'), 5) }; const bends = { value: info.bends.flatMap(q => q.map(([x, y]) => new T.Vector2(x, y))) }; this.tex = gait.value; this.meshes = []; this.dark = []
    this.parts = [['kareta', 1], ['loshad', 4], ['upryazh', 4]].map(([name, n]) => {
      const I = info.kinds[name]; const g = new T.InstancedBufferGeometry(); for (const [a, k] of [['position', 'p'], ['aN', 'n'], ['aC', 'c'], ['aJ', 'j']]) g.setAttribute(a, pk.at(`${name}.${k}`)); g.setIndex(pk.at(name + '.i')); g.setDrawRange(0, I.n[0] * 3); g.instanceCount = n
      const at = ['iAt', 'iGo', 'iUse'].map(k => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a })
      const uniforms = { uGait: gait, uHalf: { value: I.half }, uHorse: { value: info.horse }, uKind: { value: name === 'loshad' ? 1 : 0 }, uBend: bends, uDry: { value: 0 } }; this.meshes.push(still(g, mat(TEAM_V, TEAM_F, { uniforms }), 63)); this.dark.push(still(g, depth(TEAM_V, { uniforms }), 10)); return { name, at }
    }); this.show(false)
  }
  show (on) { for (const m of [...this.meshes, ...this.dark]) m.visible = on }
  /** y: где карета, way: сколько метров уже проехала, t: секунда, по ней качка */
  place (y, way, t) {
    const { land, info } = this; const h = info.horse; const high = (x, y) => land.height(x, -y); const s = sway(t)
    const put = (part, i, at, up, tilt, roll, row, dye) => { part.at[0].setXYZW(i, at.x, up, -at.y, tilt); part.at[1].setXYZW(i, at.fy, at.fx, roll, way % 1000); part.at[2].setXYZW(i, dye[0], dye[1], row, 0) }
    const [cab, horse, harness] = this.parts; const p = lane(y); const wheel = (a, b) => high(p.x + p.fx * a + p.fy * b, p.y + p.fy * a - p.fx * b); const back = (wheel(-1.45, 0.84) + wheel(-1.45, -0.84)) / 2; const fore = (wheel(1.55, 0.84) + wheel(1.55, -0.84)) / 2; const tilt = (fore - back) / 3; const roll = (wheel(0, 0.84) - wheel(0, -0.84)) / 1.68
    put(cab, 0, p, back + tilt * 1.45 + 0.02, tilt + s.pitch * 0.6, roll + s.roll * 0.7, 0, [0xffffff, 0xffffff]); this.at = p; this.floor = back + tilt * 1.45
    PAIRS.forEach(([a, b, late], i) => { const q = lane(y - a / LONG, b); const y0 = high(q.x - q.fx * 0.9, q.y - q.fy * 0.9); const y1 = high(q.x + q.fx * 0.9, q.y + q.fy * 0.9); const lean = (y1 - y0) / 1.8; const row = 64 + ((way / info.stride[2] + late) % 1 + 1) % 1 * 31.999; const from = { ...q, x: q.x - q.fx * h, y: q.y - q.fy * h }; for (const k of [horse, harness]) put(k, i, from, (y0 + y1) / 2 - lean * h + 0.02, lean, 0, row, COATS[i].map(pack)) })
    for (const { at } of this.parts) for (const a of at) a.needsUpdate = true
  }
  gone () { for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose() } for (const m of this.dark) m.material.dispose(); this.tex.dispose() }
}

// ---------------------------------------------------------------- пыль: клубы стоят там, где прошли колёса, растут, светятся против солнца и садятся
const PUFFS = 620; const Y0 = -58; const Y1 = 152; const STEPS = 64
const DUST_V = /* glsl */`uniform float uHill[${STEPS}]; uniform vec4 uRun, uDust; out vec2 vQ; out vec4 vD; out vec3 vP; out float vG;
int dabId() { return gl_VertexID >> 2; } vec2 dabCorner() { int k = gl_VertexID & 3; return vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); }
// uRun: где карета, с какой скоростью идёт на юг (метры карты в секунду), самая старая пыль, секунды. uDust: густота, рост клуба, как высоко встаёт, сколько секунд держится
void main() { vec2 c = dabCorner(); float i = float(dabId()); vec3 r = h13(i * .731 + 5.), z = h13(i * .417 + 23.); float y = mix(${Y0.toFixed(1)}, ${Y1.toFixed(1)}, (i + r.x) / ${PUFFS.toFixed(1)}), a = (y - uRun.x - 1.5) / uRun.y; vQ = c; vD = vec4(0.); vP = vec3(0.); vG = 0.;
  float life = uDust.w * (.55 + .9 * z.x); if (a < 0. || a > life || a > uRun.z || uDust.x < .002) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float k = clamp((y - (${Y0.toFixed(1)})) / ${(Y1 - Y0).toFixed(1)}, 0., 1.) * ${(STEPS - 1).toFixed(1)}; int j = min(int(k), ${STEPS - 2}); float ground = mix(uHill[j], uHill[j + 1], k - float(j)); float x = 112.508 + .307885 * y - 9.789e-5 * y * y + ${(LANE * LONG).toFixed(3)} + (r.y - .5) * (1.7 + a * (.7 + 1.5 * z.y)) + a * (.30 + .55 * r.z);
  float big = (.42 + .75 * z.y) * uDust.y * (.45 + 1.25 * sqrt(a)), up = (.18 + .9 * z.z * (1. - exp(-a * 1.3)) * (1. + .5 * a) - .05 * a * a) * uDust.z; vec3 A = vec3(x, ground + max(up, .05) + big * .42, -y - a * .12 * (z.x - .3)); vec3 E = uEye - A; float d = length(E); E /= d; vec3 X = normalize(cross(vec3(0., 1., 0.), E)), Y = cross(E, X); float w = r.z * 6.28 + a * (z.x - .5) * .7; vec2 q = c * mat2(cos(w), sin(w), -sin(w), cos(w)); vP = A + (X * q.x + Y * q.y * .82) * big; vG = ground;
  vD = vec4(uDust.x * smoothstep(0., .22, a) * pow(1. - a / life, 1.4) * (.55 + .6 * r.x) * smoothstep(.8, 3., d) / (.75 + .35 * big), r.y, z.y, big); gl_Position = projectionMatrix * viewMatrix * vec4(vP + E * min(big * .5, d * .3), 1.); }`
const DUST_F = /* glsl */`in vec2 vQ; in vec4 vD; in vec3 vP; in float vG; out vec4 o; void main() { float r = length(vQ); if (r > 1. || vD.x < .001) discard; vec2 u = vQ * .30 + vD.yz * 7.; float n = texture(uFluff, u * .55 + uTime * .012).r * .65 + texture(uDaub, u * 1.3).g * .35; float a = vD.x * smoothstep(1., .30, r + (n - .42) * 1.5 * smoothstep(0., .5, r)) * smoothstep(-.05, .55, vP.y - vG); if (a < .004) discard;
  vec3 v = normalize(vP - uEye); float sun = mix(.42, 1., sunSoft(vP, .10)) * cloud(vP.xz), fore = pow(sat(dot(v, uSun)), 3.); vec3 E = uSunC * sun * (.42 + 1.3 * fore) * (.82 + .30 * vQ.y * uSun.y + .25 * (n - .5)) + mix(uLowC, uSkyC, .62 + .25 * vQ.y); o = vec4(toS(curve(haze(vec3(.70, .565, .42) * E, vP))), sat(a)); }`
export class Pyl {
  constructor (land) {
    const hill = Array.from({ length: STEPS }, (_, i) => { const y = Y0 + (Y1 - Y0) * i / (STEPS - 1); return land.height(roadX(y), -y) }); this.run = { value: new T.Vector4(0, 7.8, 99, 0) }; this.dust = { value: new T.Vector4(0, 1, 1, 5) }
    this.m = still(quads(PUFFS), mat(DUST_V, DUST_F, { transparent: true, depthWrite: false, uniforms: { uHill: { value: hill }, uRun: this.run, uDust: this.dust } }), 90); this.m.visible = false
  }
  /** y: где карета, v: метров карты в секунду, thick: густота, big: рост клуба, high: насколько высоко, life: сколько держится, old: старше этого пыли ещё нет */
  blow (y, v, { thick = 0.5, big = 1, high = 1, life = 5, old = 99 } = {}) { this.m.visible = thick > 0.002; this.run.value.set(y, v, old, 0); this.dust.value.set(thick, big, high, life) }
  gone () { this.m.geometry.index = null; this.m.geometry.dispose(); this.m.material.dispose() }
}

// ---------------------------------------------------------------- внутри: стёганая стенка, ореховая рама и занавески. Солнце светит в другое окно, из-за спины, и на стенке лежит его пятно
export const NEAR = 0.66
const CAB_V = 'uniform vec3 uMid, uRight, uTop; out vec2 vQ; void main() { int k = gl_VertexID & 3; vec2 c = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); vQ = c * vec2(1.5, .9); gl_Position = projectionMatrix * viewMatrix * vec4(uMid + uRight * vQ.x + uTop * vQ.y, 1.); }'
const CAB_F = /* glsl */`uniform vec4 uCab; in vec2 vQ; out vec4 o;
// uCab: секунда, насколько закрыты занавески, сколько метров проехали, сила солнца
const vec2 W = vec2(.375, .222);
float hole(vec2 q) { float r = q.y > 0. ? .10 : .035; vec2 d = abs(q) - W + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
void main() { vec2 q = vQ; float t = uCab.x, shut = uCab.y; vec3 k = texture(uDaub, q * 1.55 + .3).rgb, k2 = texture(uDaub, q.yx * 3.7 + .1).rgb; float d = hole(q); vec3 a = vec3(0.), n = vec3(0., 0., 1.); float ao = 1.; bool solid = false;
  // занавеска: снизу её относит качкой, открытая подхвачена шнуром
  float s = q.x < 0. ? -1. : 1., x = q.x * s, sw = (.010 * sin(t * 6.1 + s) + .006 * sin(t * 13.3 + q.y * 9.)) * smoothstep(.24, -.24, q.y), tie = 1. - shut, waist = exp(-pow((q.y + .075) / .085, 2.)); float inner = mix(W.x - .070 + .050 * waist * tie - .030 * smoothstep(.0, .22, q.y) * tie, -.014, smoothstep(0., 1., shut)) + sw * (1. + 2. * shut), outer = W.x + .058, u = (x - inner) / (outer - inner);
  if (u > 0. && u < 1. && q.y < W.y + .030 && q.y > -W.y - .070 + .005 * sin((u * mix(4.2, 6.6, shut) + .15 * sin(q.y * 7. + s)) * 6.283 + 1.)) {
    float f = u * mix(4.2, 6.6, shut) + .22 * vn(vec2(q.y * 5., s * 3. + 2.)) + .15 * sin(q.y * 7. + s), w = sin(f * 6.283), e = cos(f * 6.283); solid = true; n = normalize(vec3(-e * mix(1.5, .95, shut) * s, .05, 1.)); ao = .52 + .48 * smoothstep(-1., .7, w); ao *= 1. - .35 * tie * waist; a = mix(vec3(.50, .315, .125), vec3(.66, .455, .21), k.r); a *= .90 + .20 * k2.g; if (tie > .5 && abs(q.y + .075) < .0115 + .0014 * w) { a = vec3(.42, .11, .07); ao = .9; } if (x - inner < .010) a = mix(a, vec3(.78, .62, .34), .8); ao *= smoothstep(-W.y - .078, -W.y + .02, q.y) * .3 + .7;
  } else if (d > 0.) {
    solid = true; if (d < .034) { a = mix(vec3(.115, .055, .028), vec3(.23, .115, .052), k2.r); float b = d / .034; n = normalize(vec3(normalize(q / W + 1e-4) * (b < .35 ? -1.2 : b > .75 ? .9 : 0.), 1.)); ao = smoothstep(0., .010, d) * .5 + .5; }
    else if (d < .040) { a = vec3(.50, .35, .13); n = normalize(vec3(0., .5, 1.)); }
    else { vec2 g = mat2(.7071, .7071, -.7071, .7071) * q / .098, c = fract(g) - .5; float e = max(abs(c.x), abs(c.y)), b = length(fract(g + .5) - .5); n = normalize(vec3(mat2(.7071, -.7071, .7071, .7071) * (c * smoothstep(.10, .50, e) * 1.7), 1.)); a = mix(vec3(.040, .088, .070), vec3(.072, .132, .102), k.r); ao = (.50 + .50 * smoothstep(.50, .33, e)) * smoothstep(.038, .085, d); if (b < .10) { a = vec3(.085, .125, .095); n = normalize(vec3(mat2(.7071, -.7071, .7071, .7071) * (fract(g + .5) - .5) * 6., 1.)); ao = 1.; } }
  }
  // кисточка на шнурке: качается сильнее всего
  vec2 p = q - vec2(-.02, W.y + .004); float sn = .30 * sin(t * 5.3) + .14 * sin(t * 8.9 + 1.); p = mat2(cos(sn), -sin(sn), sin(sn), cos(sn)) * p; if (shut < .5 && abs(p.x) < .0022 && p.y < 0. && p.y > -.062) { a = vec3(.45, .30, .12); ao = 1.; solid = true; n = vec3(0., 0., 1.); } if (shut < .5 && p.y < -.058 && p.y > -.100 && abs(p.x) < .0055 + .10 * (-.058 - p.y)) { a = mix(vec3(.42, .27, .09), vec3(.66, .48, .20), step(.5, fract(p.x * 260.))); ao = .75; solid = true; n = normalize(vec3(p.x * 60., .2, 1.)); }
  if (!solid) discard;
  // свет: от своего окна рассеянный, из-за спины солнце. Тени придорожных деревьев бегут по стенке навстречу
  vec2 z = q - vec2(.035 + .012 * sin(t * 5.1), -.045 + .010 * sin(t * 9.1)); float spot = smoothstep(.030, -.030, max(abs(z.x + z.y * .10) - .42, abs(z.y) - .20)), run = uCab.z * .42 + q.x * .55, leaf = smoothstep(.36, .60, vn(vec2(run, 3.)) * .62 + vn(vec2(run * 3.1 + q.y * 1.3, q.y * 2.6 + 7.)) * .38); float sun = spot * mix(.05, 1., leaf) * uCab.w;
  vec3 S = normalize(vec3(-.18, .22, 1.)), amb = mix(uLowC, uSkyC, .45) * (.86 + .30 * exp(-max(d, 0.) * 7.)) + uSunC * .020; vec3 E = amb * ao * (.8 + .2 * n.y) + uSunC * (.40 * sun * sat(dot(n, S)) * mix(.55, 1., ao)); vec3 c = a * E * (.80 + .40 * k.b); c *= mix(vec3(1.10, .98, .86), vec3(.92, 1., 1.12), k.r); o = vec4(toS(curve(c)), 1.); }`
export class Salon {
  constructor () { this.cab = { value: new T.Vector4() }; this.mid = { value: V(0, 0, 0) }; this.right = { value: V(1, 0, 0) }; this.top = { value: V(0, 1, 0) }; this.m = still(quads(1), mat(CAB_V, CAB_F, { uniforms: { uCab: this.cab, uMid: this.mid, uRight: this.right, uTop: this.top } }), 70); this.m.visible = false }
  /** at: середина окна, r и u: вправо и вверх по стенке, t секунда, shut занавески, way сколько проехали, sun сила солнца */
  set (at, r, u, t, shut, way, sun) { this.m.visible = true; this.mid.value.copy(at); this.right.value.copy(r); this.top.value.copy(u); this.cab.value.set(t, shut, way, sun) }
  gone () { this.m.geometry.index = null; this.m.geometry.dispose(); this.m.material.dispose() }
}

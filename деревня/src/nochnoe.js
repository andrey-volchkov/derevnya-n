// Ночное: чем занят берег в начале фильма, пока над деревней встаёт солнце (nachalo.js). Мальчишки стерегут лошадей у костра, старик плывёт в лодке с удочкой, над водой тянет туман.
// Просил Андрей 28 декабря 2026: слева внизу была «пустая зона», а это начальный кадр. Лошади пасутся там и днём (LIFE[1800].stand в melochi.js), остальное живёт только на рассвете.
//   const night = new Nochnoe(app); night.step(t)      // t: секунда рассвета
//   night.gone()                                       // рассвет кончился
import { DAB_F, DAB_V, LAY, T, U, V, mat, quads, rng, smooth, still, table } from './core.js'
import { Fires } from './ogon.js'
import { Piece } from './podvizh.js'
import { smoke } from './strokes.js'

export const HEARTH = [-47.6, -50.6]                        // костёр на берегу, метры карты
const FROM = [-22, -72]; const TO = [-10.5, -77.5]; const LONG = 24      // откуда и куда сносит лодку и за сколько секунд
const EMBER = [6, 15.5]                                     // когда костёр прогорает, секунды рассвета
const WISPS = 90; const WAKE = 44
// клочья тумана: мягкие, без краёв, ползут над водой и берегом. Цвет берут у самого воздуха, поэтому розовеют вместе с ним
const WISP_V = /* glsl */`uniform sampler2D uSet; uniform float uThin; out vec2 vQ; out vec3 vC; out float vFade; flat out float vR;
void main() { int i = gl_VertexID >> 2, c = gl_VertexID & 3; vQ = vec2(c == 1 || c == 2 ? 1. : -1., c > 1 ? 1. : -1.); vec4 P = texelFetch(uSet, ivec2(i & 255, i >> 8), 0); vec3 r = h13(P.w * 917.), z = h13(P.w * 313. + 5.); float t = fract(r.x + uTime * (.016 + .012 * r.y)), wide = 5. + 6. * z.x, tall = .8 + 1.1 * z.y;
  vec3 A = P.xyz + vec3((t - .5) * (9. + 8. * r.z), tall * .75 + .4 * t, (t - .5) * 3.), E = normalize(uEye - A), X = normalize(vec3(E.z, 0., -E.x)); vFade = uThin * smoothstep(0., .35, t) * smoothstep(1., .55, t) * (.45 + .55 * r.z); vC = airy(-E) * (1.06 + .16 * z.z); vR = P.w; vec3 W = A + X * vQ.x * wide + vec3(0., vQ.y * tall, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.); }`
const WISP_F = /* glsl */`in vec2 vQ; in vec3 vC; in float vFade; flat in float vR; out vec4 o;
void main() { float d = dot(vQ, vQ); if (d > 1.) discard; float n = texture(uDaub, vQ * vec2(.30, .10) + vR * 7. + uTime * .003).g; float a = vFade * pow(1. - d, 1.6) * smoothstep(.15, .85, n + .35 * (1. - d)); o = vec4(toS(curve(vC)), a); }`
const SOFT_F = DAB_F.replace('in float vT, vS;', 'in float vT, vS, vFade;').replace('smoothstep(.22, .62, b.r)', 'smoothstep(.22, .95, b.r) * vFade')
// след лодки: две расходящиеся полоски света
const WAKE_V = DAB_V + /* glsl */`uniform vec4 uBoat; uniform float uThin, uSea; out float vFade;
void main() { int i = dabId(); float s = float(i >> 1) / ${WAKE / 2}., side = (i & 1) == 0 ? 1. : -1.; vec3 r = h13(float(i) * 1.71 + 2.); float back = 1.6 + 11. * s + .5 * r.x; vec3 f = vec3(uBoat.z, 0., uBoat.w), l = vec3(f.z, 0., -f.x), A = vec3(uBoat.x, uSea + .045, uBoat.y) - f * back + l * side * (.30 + .20 * back + .12 * sin(uTime * 1.3 + s * 9.)); vec3 E = normalize(uEye - A);
  vFade = uThin * (1. - s) * (.55 + .45 * r.y); vC = vec4(toS(curve(airy(-E) * 1.25)), .1); put(dabCorner(), A, normalize(-f + l * side * .24), vec3(0., 1., 0.), .55 + .5 * r.z, .05 + .05 * r.x, 0., .01, r.z, vec3(0.)); }`

export class Nochnoe {
  constructor (app) {
    this.app = app; const { land, scene, folk } = app; const [x, y] = HEARTH; const h = land.height(x, -y); const r = rng(41); const a = []
    // над водой гуще, на берегу реже
    for (let i = 0; i < WISPS; i++) { const k = r(); const wet = i < WISPS * 0.72; const px = wet ? -46 + 62 * k : -58 + 40 * k; const py = wet ? -60 - 22 * k + 9 * (r() - 0.5) * 2 : -46 - 5 * k + 7 * (r() - 0.5) * 2; a.push(px, Math.max(land.height(px, -py), land.water) + 0.25 + 1.0 * r() * r(), -py, r()) }
    const uniforms = { uThin: this.thin = { value: 0 } }; const soft = (n, v, f, own) => still(quads(n), mat(v, f, { transparent: true, depthWrite: false, uniforms: { ...uniforms, ...own } }), 88)
    this.mist = soft(WISPS, WISP_V, WISP_F, { uSet: { value: table(new Float32Array(a)) } }); this.wake = soft(WAKE, WAKE_V, SOFT_F, { uBoat: this.boat = { value: new T.Vector4() }, uSea: { value: land.water } }); this.smoke = smoke([[x, y, h + 0.7]], 0.8); this.fire = new Fires(scene); this.fire.set(0, { at: [x, y, h + 0.12], color: [1, 0.42, 0.12], reach: 9 })
    this.lodka = new Piece(app.goods, 'lodka', app.veil, null, true); this.meshes = [this.mist, this.wake, this.smoke, this.lodka.mesh]; scene.add(...this.meshes); this.men = (folk?.men || []).filter(m => m.dawn); for (const m of this.men) m.gone = false; this.old = this.men.find(m => m.dawn === 'lodka'); this.step(0)
  }
  step (t) {
    const { land } = this.app; const k = 1 - smooth(...EMBER, t); this.thin.value = 0.62 * smooth(0, 5, t) * (1 - 0.45 * smooth(13, 21, t)); this.smoke.material.uniforms.uPuff.value = 0.55 + 0.35 * k
    this.fire.set(0, { power: 6 * k, flame: 0.8 * k, halo: 3.6 * k, glow: 0.55 }); this.fire.step(U.uTime.value)
    // лодку сносит, она чуть покачивается; старик стоит на корме
    const u = t / LONG; const px = FROM[0] + (TO[0] - FROM[0]) * u; const py = FROM[1] + (TO[1] - FROM[1]) * u; const a = Math.atan2(TO[1] - FROM[1], TO[0] - FROM[0]); const c = Math.cos(a); const s = Math.sin(a); const rock = 0.022 * Math.sin(t * 1.1); const lift = land.water + 0.02 * Math.sin(t * 0.9)
    const f = V(c, 0.01 * Math.sin(t * 0.7), -s).normalize(); const up = V(0, 1, 0).addScaledVector(V(-s, 0, -c), rock).normalize(); const l = up.clone().cross(f).normalize(); this.lodka.pose(V(px, lift, -py), f, l, up); this.lodka.far(this.app.camera.position); this.boat.value.set(px, -py, c, -s)
    const m = this.old; if (m) { m.home = [px - 0.55 * c, py - 0.55 * s]; m.az = 90 - a * 180 / Math.PI + 62; m.down = land.height(m.home[0], -m.home[1]) - lift + 0.06 }
  }
  gone () { if (!this.app) return; const { scene } = this.app; for (const m of this.men) m.gone = true; this.fire.gone(); this.lodka.gone(); for (const m of this.meshes) { scene.remove(m); if (m !== this.lodka.mesh) { m.geometry.dispose(); m.material.dispose() } } this.app = null }
}

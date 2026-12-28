// Ливень 1837 года (proezd.js): струи вокруг глаз, брызги на земле и капель с застрех. Лужи и потёки на стенах в краске самой деревни (pobelka.js), сила у всех одна: PARAD.uLiven.x.
import { T, mat, quads, still } from './core.js'
import { LAND } from './land.js'
import { PARAD } from './pobelka.js'

const N = 5200; const SPLASH = 560; const DROPS = 90
const CORNER = 'int dabId() { return gl_VertexID >> 2; } vec2 dabCorner() { int k = gl_VertexID & 3; return vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); } uniform float uClock; uniform vec2 uLiven; out vec2 vQ; out vec4 vD;\n'
const FRAG = 'in vec2 vQ; in vec4 vD; out vec4 o; void main() { float a = vD.w * smoothstep(1., .3, abs(vQ.y)) * smoothstep(1., .55, abs(vQ.x)); if (a < .004) discard; o = vec4(vD.rgb, a); }'
const LIGHT = 'vec3 lit(vec3 P, float k) { return toS(curve(haze((uSkyC * 1.25 + uLowC * .4 + uSunC * .10) * k, P))); }\n'
const RAIN_V = CORNER + LIGHT + /* glsl */`void main() { vec2 c = dabCorner(); float i = float(dabId()); vQ = c; vec3 r = h13(i * .731 + 3.), z = h13(i * .417 + 11.), B = i < ${N * 0.6}. ? vec3(9., 7., 9.) : vec3(24., 13., 24.), F = vec3(1.1 + .4 * z.x, -(9. + 2.5 * r.y), .5); vec3 A = uEye + mod(r * B + F * uClock - uEye, B) - B * .5; float d = distance(A, uEye), k = smoothstep(.7, 2.2, d) * (1. - smoothstep(B.x * .34, B.x * .5, d)); if (z.z > uLiven.x || k < .01) { gl_Position = vec4(2., 2., 2., 1.); vD = vec4(0.); return; }
  vec3 E = normalize(uEye - A), X = normalize(F), Y = normalize(cross(E, X)); float len = .16 + .20 * z.y + .016 * d, wid = max(.0022, uPx * d * 1.05); vec3 P = A + X * (c.x * len) + Y * (c.y * wid); vD = vec4(lit(A, .95), k * (.26 + .26 * z.x)); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`
// брызги: капля ударила, встал венчик и пропал. Каждые полсекунды на новом месте
const SPLASH_V = LAND + CORNER + LIGHT + /* glsl */`void main() { vec2 c = dabCorner(); float i = float(dabId()), beat = uClock * 2.6 + h21(vec2(i, 3.)), n = floor(beat), t = beat - n; vec3 r = h13(i * .731 + n * 1.37); vQ = c; vec2 B = i < ${SPLASH * 0.5}. ? vec2(9.) : vec2(26.), w = uEye.xz + mod(r.xy * B - uEye.xz, B) - B * .5; float h = relief(w).x, d = distance(vec3(w.x, h, w.y), uEye); if (r.z > uLiven.x || t > .42 || d < 1.4) { gl_Position = vec4(2., 2., 2., 1.); vD = vec4(0.); return; }
  float k = t / .42, s = (.022 + .030 * r.z) * (.5 + 1.1 * k) + uPx * d; vec3 A = vec3(w.x, h + .015 + s * .9, w.y), E = normalize(uEye - A), X = normalize(cross(vec3(0., 1., 0.), E)); vD = vec4(lit(A, 1.2), (1. - k) * .55); gl_Position = projectionMatrix * viewMatrix * vec4(A + X * c.x * s * 1.5 + vec3(0., c.y * s, 0.) + E * .03, 1.); }`
// капель: с застрехи от одного её конца до другого
const DROP_V = CORNER + LIGHT + /* glsl */`uniform vec4 uA, uB; uniform float uThick; void main() { vec2 c = dabCorner(); float i = float(dabId()); vec3 r = h13(i * .731 + 9.); vQ = c; float beat = uClock * (.55 + .5 * r.y) + r.z * 7., n = floor(beat), t = (beat - n) / (.55 + .5 * r.y), fall = t - .45, y = fall > 0. ? 4.9 * fall * fall : 0.; vec3 A = mix(uA.xyz, uB.xyz, r.x + .01 * h21(vec2(n, i))); float high = uA.w; if (h21(vec2(n, i + 7.)) > uThick || y > high) { gl_Position = vec4(2., 2., 2., 1.); vD = vec4(0.); return; }
  A.y -= y; float d = distance(A, uEye), len = .018 + .05 * min(fall, .6) * step(0., fall), wid = max(.006, uPx * d * 1.1); vec3 E = normalize(uEye - A), Y = normalize(cross(E, vec3(0., 1., 0.))); vD = vec4(lit(A, 1.5), .75 * smoothstep(0., .3, t)); gl_Position = projectionMatrix * viewMatrix * vec4(A + vec3(0., c.x * len, 0.) + Y * (c.y * wid), 1.); }`

export class Liven {
  /** eave: [откуда, куда] застреха, метры браузера, и сколько от неё до земли */
  constructor (G, eave, high) {
    this.clock = { value: 0 }; this.thick = { value: 0 }; const own = { uClock: this.clock, uLiven: PARAD.uLiven }; const make = (v, n, u, order) => { const m = still(quads(n), mat(v, FRAG, { transparent: true, depthWrite: false, uniforms: { ...u, ...own } }), order); m.visible = false; return m }
    this.rain = make(RAIN_V, N, {}, 92); this.splash = make(SPLASH_V, SPLASH, G, 91); this.drops = make(DROP_V, DROPS, { uA: { value: new T.Vector4(...eave[0].toArray(), high) }, uB: { value: new T.Vector4(...eave[1].toArray(), 0) }, uThick: this.thick }, 91); this.meshes = [this.rain, this.splash, this.drops]
  }
  /** t: часы дождя, секунды; drip: насколько часто каплет с застрехи */
  step (t, drip) { this.clock.value = t; this.thick.value = drip; const on = PARAD.uLiven.value.x > 0.01; this.rain.visible = this.splash.visible = on; this.drops.visible = drip > 0.01 }
  gone () { for (const m of this.meshes) { m.geometry.index = null; m.geometry.dispose(); m.material.dispose() } }
}

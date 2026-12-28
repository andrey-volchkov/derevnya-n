// Солнце, которое встаёт: круг и сияние вокруг него. Нужно началу фильма (nachalo.js): в обычный день солнце стоит за спиной у зрителя, и рисовать его незачем.
//   const sun = new Solnce(scene); sun.set(249, 2.5, 1, 0.4)      // азимут и высота в градусах, сила, насколько оно уже белое: 0 красное, 1 дневное
//   sun.gone()
// Рисуется сразу за деревней: дома и деревья его закрывают. Стоит далеко, поэтому от движения камеры не сдвигается.
import { T, mat, quads, still, sunDir } from './core.js'

const DISC = 1.5; const GLOW = 24      // радиус круга и сияния, градусы
const SUN_V = /* glsl */`uniform vec4 uOrb; out vec2 vQ; void main() { int k = gl_VertexID & 3; vQ = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); vec3 X = normalize(cross(vec3(0., 1., 0.), -uOrb.xyz)), Y = cross(-uOrb.xyz, X); gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(uOrb.xyz + (X * vQ.x + Y * vQ.y) * ${Math.tan(GLOW * Math.PI / 180).toFixed(4)}, 1.); gl_Position.z = gl_Position.w * .99997; }`
const SUN_F = /* glsl */`uniform vec4 uOrb; uniform float uPale; in vec2 vQ; out vec4 o; void main() { float d = length(vQ); if (d > 1.) discard; float g = d * ${(GLOW / DISC).toFixed(2)}, k = texture(uDaub, vQ * 1.7).g; float disc = smoothstep(1.08, .90, g + (k - .5) * .10), near = exp(-max(g - 1., 0.) * .62), far = pow(1. - d, 2.6) * (.86 + .28 * k);
  vec3 body = mix(vec3(1., .44, .16), vec3(1., .80, .50), uPale), air = mix(vec3(.62, .22, .10), vec3(.62, .42, .22), uPale); o = vec4((body * disc * .9 + air * (near * .42 + far * .34)) * uOrb.w, 0.); }`

export class Solnce {
  constructor (scene) {
    this.scene = scene; this.orb = { value: new T.Vector4(0, 1, 0, 0) }; this.pale = { value: 0 }
    this.mesh = still(quads(1), mat(SUN_V, SUN_F, { uniforms: { uOrb: this.orb, uPale: this.pale }, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }), 71); this.mesh.visible = false; scene.add(this.mesh)
  }
  set (az, el, power, pale) { const d = sunDir(az, el); this.orb.value.set(d.x, d.y, d.z, power); this.pale.value = pale; this.mesh.visible = power > 0.002; return d }
  /** то же, если солнце уже поставили: куда смотреть, одним вектором (chas.js) */
  aim (d, power, pale) { this.orb.value.set(d.x, d.y, d.z, power); this.pale.value = pale; this.mesh.visible = power > 0.002 }
  gone () { this.scene.remove(this.mesh); this.mesh.geometry.index = null; this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}

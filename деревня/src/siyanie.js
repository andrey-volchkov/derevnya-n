// Обработка готовой картины для пробы «кино» (svet.js): сияние вокруг светлого, лучи от солнца и общий тон.
// Когда KINO.uKino.x, y и uTone равны нулю, картина в точности прежняя, а проходы сияния не запускаются.
import { Pass, T, U, V, smooth, target } from './core.js'

// uKino: сияние, лучи, насколько зелень уходит в оливу, сочность. uTone: сила общего тона и глубина теней, uCold и uWarm: краска теней и света. uSunAt: где солнце на экране и насколько камера к нему повёрнута
export const KINO = { uKino: { value: new T.Vector4(0, 0, 0, 1) }, uTone: { value: new T.Vector2() }, uCold: { value: V(1, 1, 1) }, uWarm: { value: V(1, 1, 1) }, uGlowC: { value: V(1, 0.8, 0.5) }, uSunAt: { value: V(0, 0, 0) }, uCut: { value: 0.72 }, uGlow: { value: null }, uRays: { value: null } }

// ---------------------------------------------------------------- сияние и лучи: пять маленьких проходов, самый большой в четверть экрана по стороне
const BRIGHT = 'uniform sampler2D uImg, uDep; uniform vec2 uStep; uniform float uCut; void main() { vec3 c = vec3(0.); float s = 0.; for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) { vec2 u = vUv + vec2(x, y) * uStep; c += textureLod(uImg, u, 0.).rgb; s += step(.99998, textureLod(uDep, u, 0.).r); } c *= .25; float l = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(uCut, 1., l), s * .25 * smoothstep(.35, .95, l)); }'
const BLUR = 'uniform sampler2D uImg; uniform vec2 uStep; void main() { vec4 c = textureLod(uImg, vUv, 0.) * .1964; for (int i = 0; i < 3; i++) { float d = i == 0 ? 1.4118 : i == 1 ? 3.2941 : 5.1765, w = i == 0 ? .2969 : i == 1 ? .0945 : .0104; c += (textureLod(uImg, vUv + uStep * d, 0.) + textureLod(uImg, vUv - uStep * d, 0.)) * w; } o = c; }'
const RAYS = 'uniform sampler2D uImg; uniform vec3 uSunAt; uniform float uWide; void main() { vec2 d = (uSunAt.xy - vUv) / 28. * .92; float s = 0., w = 1., all = 0.; vec2 u = vUv + d * h21(gl_FragCoord.xy); for (int i = 0; i < 28; i++) { vec2 q = clamp(u, .002, .998), r = (q - uSunAt.xy) * vec2(uWide, 1.); s += textureLod(uImg, q, 0.).a * exp(-dot(r, r) * 3.2) * w; all += w; w *= .965; u += d; } vec2 r = (vUv - uSunAt.xy) * vec2(uWide, 1.); o = vec4(s / all * exp(-dot(r, r) * .55)); }'
export class Siyanie {
  constructor () { this.bright = new Pass(BRIGHT, { uImg: { value: null }, uDep: { value: null }, uStep: { value: new T.Vector2() }, uCut: KINO.uCut }); this.blur = new Pass(BLUR, { uImg: { value: null }, uStep: { value: new T.Vector2() } }); this.rays = new Pass(RAYS, { uImg: { value: null }, uSunAt: KINO.uSunAt, uWide: { value: 1.7 } }); this.t = [] }
  size (w, h) { const a = [[4, 4], [8, 8], [8, 8], [4, 4]].map(([x, y]) => [Math.ceil(w / x), Math.ceil(h / y)]); if (this.t.length && this.t[0].width === a[0][0] && this.t[0].height === a[0][1]) return; this.drop(); this.t = a.map(([x, y]) => target(x, y, 0, false)) }
  run (renderer, src, camera) {
    const k = KINO.uKino.value; if (k.x < 0.001 && k.y < 0.001) return; const { width: w, height: h } = src; this.size(w, h); const [q, a, b, r] = this.t
    this.bright.u.uImg.value = src.texture; this.bright.u.uDep.value = src.depthTexture; this.bright.u.uStep.value.set(1 / w, 1 / h); this.bright.run(renderer, q)
    let from = q; for (const wide of [1, 2.2]) { this.blur.u.uImg.value = from.texture; this.blur.u.uStep.value.set(wide / a.width, 0); this.blur.run(renderer, a); this.blur.u.uImg.value = a.texture; this.blur.u.uStep.value.set(0, wide / a.height); this.blur.run(renderer, b); from = b } KINO.uGlow.value = b.texture
    // солнце за спиной: лучей нет
    const d = U.uDawn.value; const f = camera.getWorldDirection(V(0, 0, 0)).dot(d); const p = d.clone().multiplyScalar(4000).add(camera.position).project(camera); const on = f > 0.05 ? smooth(0.1, 0.45, f) * (1 - smooth(1.2, 2.2, Math.max(Math.abs(p.x), Math.abs(p.y)))) : 0
    KINO.uSunAt.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, on); if (on > 0.001 && k.y > 0.001) { this.rays.u.uImg.value = q.texture; this.rays.u.uWide.value = w / h; this.rays.run(renderer, r) } KINO.uRays.value = r.texture
  }
  drop () { for (const t of this.t) t.dispose(); this.t = [] }
}
// последний проход картины (village.js): сияние и лучи до холста, тон в самом конце
export const KINO_F = /* glsl */`uniform sampler2D uGlow, uRays; uniform vec4 uKino; uniform vec2 uTone; uniform vec3 uCold, uWarm, uGlowC, uSunAt;
vec3 shine(vec3 c) { if (uKino.x > .001) { vec3 g = textureLod(uGlow, vUv, 0.).rgb * uKino.x; c += g * (1. - c * .75); } if (uKino.y > .001 && uSunAt.z > .001) c += uGlowC * textureLod(uRays, vUv, 0.).r * uKino.y * uSunAt.z * (1. - c * .6); return c; }
vec3 tone(vec3 c) { if (uTone.x < .001) return c; float l = dot(c, vec3(.3, .59, .11)), g = sat((c.g - max(c.r * .92, c.b)) * 3.2); vec3 q = mix(c, vec3(l) * vec3(1.02, .98, .62), g * uKino.z); q = mix(vec3(dot(q, vec3(.3, .59, .11))), q, uKino.w); q *= mix(uCold, uWarm, smoothstep(.08, .72, l)); q = mix(q, q * q * (3. - 2. * q), uTone.y); return mix(c, q, uTone.x); }
`

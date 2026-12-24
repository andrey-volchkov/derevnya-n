// Картина переписывается: по старому кадру проходят широкие мазки, под ними уже новая сцена. Вид «после ответа» выбрал Андрей 24 декабря 2026.
//   const p = app.repaint; p.begin([x, y, высота]) запоминает кадр, который сейчас на экране; потом рассказ разом меняет сцену, и мазки расходятся от этой точки карты. await p.done
// Старый кадр лежит на холсте, который живёт между кадрами. Каждый мазок кладём на него один раз, пока он ведётся, поэтому стоит это мало. Краску мазок берёт с нового кадра, направление от того, что там нарисовано:
// вдоль крыши, дороги, края леса. Слои: широкие, поверх средние, потом такие же мазки снимают холст, и под ними живая деревня.
// Пока холст сохнет, камера стоит. Тронул зритель что угодно: остаток сходит за полсекунды.
import { HEAD, Pass, T, U, clamp, quads, rng, still, table, target } from './core.js'

const PARTS = 10      // из скольких кусков мазок, чтобы он гнулся
//          ширина и длина, доли высоты экрана; во сколько слоёв кладём; когда начинаем и сколько ведём один мазок, секунд; насколько слушается рисунка
const LAYERS = [{ wide: 0.135, long: 0.62, thick: 3.4, from: 0, last: 0.62, heed: 0.55 }, { wide: 0.058, long: 0.27, thick: 3.0, from: 0.75, last: 0.42, heed: 0.95 }, { wide: 0.088, long: 0.36, thick: 5.2, from: 1.75, last: 0.55, heed: 0.9 }]
const SPREAD = 1.15; const TAIL = 0.45      // за сколько секунд волна доходит до дальнего угла; последние остатки
export const LENGTH = LAYERS[2].from + SPREAD + 0.25 + LAYERS[2].last + TAIL

const STROKE_V = /* glsl */`uniform sampler2D uSet, uNew; uniform float uClock, uWas, uRatio; uniform vec3 uLayer[3]; out vec2 vS; out vec2 vHome; out vec2 vAcross; out float vLod, vSeed, vA, vB, vScale; flat out int vKind;
vec3 seen(vec2 p, float l) { return textureLod(uNew, vec2(p.x / uRatio, p.y), l).rgb; }
float grey(vec2 p, float l) { return dot(seen(p, l), vec3(.3, .59, .11)); }
void main() { int id = gl_VertexID >> 2, n = id / ${PARTS}, part = id % ${PARTS}, k = gl_VertexID & 3; vec4 a = texelFetch(uSet, ivec2((n * 2) % 1024, (n * 2) / 1024), 0), b = texelFetch(uSet, ivec2((n * 2 + 1) % 1024, (n * 2) / 1024), 0);
  int kind = int(b.x); vec3 L = uLayer[kind]; float last = L.z, at = a.z; vA = clamp((uWas - at) / last, 0., 1.); vB = clamp((uClock - at) / last, 0., 1.); if (vB <= 0. || vA >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float wide = L.x * b.y, len = L.y * b.z; vec2 c = a.xy; float l = log2(max(wide * 320. * .5, 1.)), e = wide * .7;
  // поперёк перепада яркости: мазок идёт вдоль края предмета. Где ровно, рука ведёт наискось
  vec2 g = vec2(grey(c + vec2(e, 0.), l) - grey(c - vec2(e, 0.), l), grey(c + vec2(0., e), l) - grey(c - vec2(0., e), l)); float s = length(g); vec2 own = vec2(cos(a.w), sin(a.w)), d = vec2(-g.y, g.x) / max(s, 1e-4); if (dot(d, own) < 0.) d = -d; d = normalize(mix(own, d, smoothstep(.015, .10, s) * b.w));
  float u = (float(part) + (k == 1 || k == 2 ? 1. : 0.)) / ${PARTS}., v = k > 1 ? 1. : -1., seed = fract(a.w * 7.31 + a.z * 3.7 + c.x * 5.1), bend = (seed - .5) * .30; vec2 q = vec2(-d.y, d.x);
  float turn = bend * (2. * u - 1.); vec2 q1 = normalize(q - d * turn * 1.6); vec2 P = c + d * (u - .5) * len + q * bend * len * .5 * (1. - 4. * (u - .5) * (u - .5)) + q1 * v * wide * .5;
  vS = vec2(u, v); vHome = c - d * len * .22; vAcross = q * wide * .42; vLod = max(l - 1.2, 0.); vSeed = seed * 91.; vScale = len / wide; vKind = kind; gl_Position = vec4(P.x / uRatio * 2. - 1., P.y * 2. - 1., 0., 1.); }`
const STROKE_F = /* glsl */`uniform sampler2D uNew; uniform float uRatio; uniform vec2 uSize; in vec2 vS; in vec2 vHome; in vec2 vAcross; in float vLod, vSeed, vA, vB, vScale; flat in int vKind; out vec4 o;
float hair(float v, float u) { vec2 p = vec2(u * vScale * .030 + vSeed, v * .046 + vSeed * .37); return texture(uDaub, p).g * .7 + texture(uDaub, p * vec2(.7, 2.9) + .31).r * .3; }
void main() { float u = vS.x, v = vS.y, h = hair(v, u), lane = texture(uDaub, vec2(vSeed * .13, v * .09 + vSeed * .71)).b;
  // фронт рваный: каждая щетина идёт чуть впереди или позади соседней. Кладём только то, что прошли с прошлого кадра
  float w = u + (lane - .5) * .13 + (h - .5) * .05, a = mix(-.12, 1.12, vA), b = mix(-.12, 1.12, vB); if (w <= a || w > b) discard;
  float side = 1. - abs(v) + (h - .5) * .30, dry = smoothstep(.80, 1.06, u + (.5 - lane) * .34); float c = smoothstep(.05, .13, side) * smoothstep(-.01, .05, u + (h - .5) * .10) * (1. - smoothstep(.42, .60, dry * (.62 + .76 * (1. - h))));
  if (c < .01) discard; if (vKind == 2) { o = vec4(0., 0., 0., c); return; }
  // краска на кисти: полоса с нового кадра, которую щетина тянет за собой, и немного того, что под ней
  vec2 here = gl_FragCoord.xy / uSize; vec3 load = textureLod(uNew, (vHome + vAcross * v) / vec2(uRatio, 1.), vLod).rgb, own = textureLod(uNew, here, vLod).rgb; vec3 t = mix(load, own, vKind == 0 ? .42 : .62);
  // густая краска: свет сбоку на бороздки и на валик по краю
  float r = hair(v + .07, u) - hair(v - .07, u), edge = smoothstep(.30, .08, side); t *= 1. + clamp(r * .55, -.12, .16) + (h - .5) * .10; t *= 1. + edge * (v > 0. ? .13 : -.15); o = vec4(t, c); }`
const COVER = 'uniform sampler2D uLive, uCloth; uniform float uLeft; void main() { vec4 p = texture(uCloth, vUv); float a = p.a * uLeft; o = vec4(mix(texture(uLive, vUv).rgb, p.rgb, a), 1.); }'
const COPY = 'uniform sampler2D uImg; uniform vec2 uStep; void main() { vec3 s = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(uImg, vUv + vec2(x, y) * uStep).rgb; o = vec4(s / 9., 1.); }'

export class Repaint {
  constructor (app) { this.app = app; this.on = false; this.done = Promise.resolve() }

  // мазки на весь экран, от середины к краям; числа зависят только от формы экрана
  plan (ratio, [cx, cy]) {
    const r = rng(17); const list = []; const far = Math.max(...[[0, 0], [ratio, 0], [0, 1], [ratio, 1]].map(([x, y]) => Math.hypot(x - cx, y - cy)))
    LAYERS.forEach((L, kind) => {
      const n = Math.ceil(ratio * 1.1 * L.thick / (L.wide * L.long)); const nx = Math.max(2, Math.round(Math.sqrt(n * ratio * 0.55))); const ny = Math.ceil(n / nx)
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = ((i + 0.5 + (r() - 0.5) * 1.3 + (j % 2) * 0.5) / nx * 1.12 - 0.08) * ratio; const y = (j + 0.5 + (r() - 0.5) * 1.4) / ny * 1.08 - 0.04; const d = Math.hypot(x - cx, y - cy) / far; list.push({ at: L.from + Math.pow(d, 0.8) * SPREAD + r() * 0.25, x, y, a: -0.35 + (r() - 0.5) * 0.9 + (r() < 0.12 ? 1.2 : 0), kind, w: 0.75 + r() * 0.55, l: 0.75 + r() * 0.6, heed: L.heed }) }
    })
    list.sort((p, q) => p.kind - q.kind || p.at - q.at); const a = new Float32Array(list.length * 8); list.forEach((q, i) => a.set([q.x, q.y, q.at, q.a, q.kind, q.w, q.l, q.heed], i * 8)); this.count = list.length; return a
  }

  /** запомнить кадр. at: точка карты, от которой пойдут мазки */
  begin ([x, y, z = 1]) {
    this.stop(); const { app } = this; const { renderer, camera, view } = app; const w = renderer.domElement.width; const h = renderer.domElement.height; const ratio = w / h; const p = new T.Vector3(x, app.land.height(x, -y) + z, -y).project(camera); const c = p.z < 1 ? [clamp(p.x * 0.5 + 0.5) * ratio, clamp(p.y * 0.5 + 0.5)] : [ratio / 2, 0.5]
    this.cloth = target(w, h, 0, false); this.live = target(w, h, 0, false); this.small = new T.WebGLRenderTarget(Math.round(320 * ratio), 320, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter })
    this.set = table(this.plan(ratio, c), 1024); const u = this.u = { uSet: { value: this.set }, uNew: { value: this.small.texture }, uClock: { value: 0 }, uWas: { value: 0 }, uRatio: { value: ratio }, uSize: { value: new T.Vector2(w, h) }, uLayer: { value: LAYERS.map(L => new T.Vector3(L.wide, L.long, L.last)) } }
    const m = (kind) => { const q = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...u }, vertexShader: HEAD + STROKE_V, fragmentShader: HEAD + STROKE_F, side: T.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation }); if (kind) Object.assign(q, { blendSrc: T.ZeroFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor }); else Object.assign(q, { blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor }); return q }
    const lay = this.set.image.data; let first = 0; while (first < this.count && lay[first * 8 + 4] < 2) first++; this.scene = new T.Scene(); this.scene.add(still(quads(first * PARTS), m(0), 1), still(quads((this.count - first) * PARTS, first * PARTS), m(1), 2)); this.eye = new T.Camera()
    this.cover = new Pass(COVER, { uLive: { value: this.live.texture }, uCloth: { value: this.cloth.texture }, uLeft: { value: 1 } }); this.copy = new Pass(COPY, { uImg: { value: this.live.texture }, uStep: { value: new T.Vector2(1 / (320 * ratio) / 3, 1 / 320 / 3) } })
    view.onto = this.cloth; view.over = () => {}; app.draw(); view.onto = this.live; view.over = () => this.paint(); this.t = 0; this.rush = 1; this.fresh = true; this.on = true; this.size = [w, h]; this.done = new Promise(a => { this.end = a }); return this.done
  }
  /** зритель взялся за мышь: досыхаем быстро */
  hurry () { if (this.on) this.rush = 6 }
  step (dt) { if (!this.on || this.fresh) return; this.t += Math.min(dt, 0.05) * this.rush; const { width: w, height: h } = this.app.renderer.domElement; if (this.t >= LENGTH || w !== this.size[0] || h !== this.size[1]) this.stop() }
  // после каждого кадра деревни: положить то, что рука прошла за это время, и показать
  paint () {
    const { renderer } = this.app; if (this.fresh) { this.copy.run(renderer, this.small); this.fresh = false }
    if (this.app.calm) this.cover.u.uLeft.value = clamp(1 - this.t / 1.2); else if (this.t > this.u.uClock.value) { this.u.uWas.value = this.u.uClock.value; this.u.uClock.value = this.t; const auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(this.cloth); renderer.render(this.scene, this.eye); renderer.autoClear = auto; this.cover.u.uLeft.value = clamp((LENGTH - this.t) / TAIL) }
    this.cover.run(renderer)
  }
  stop () { if (!this.on) return; this.on = false; const { view } = this.app; view.onto = null; view.over = () => {}; for (const q of [this.cloth, this.live, this.small, this.set, this.cover.m, this.copy.m]) q.dispose(); this.scene.traverse(o => { if (o.isMesh) o.material.dispose() }); this.end() }
}

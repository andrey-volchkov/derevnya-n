// Общий свет: солнце, небо, тени, таблица цвета, дымка. Одни и те же формулы для всех предметов.
import * as T from 'three'
import { tex } from './load.js'

export const U = {
  uSunDir: { value: new T.Vector3() }, uSunCol: { value: new T.Vector3() }, uSH: { value: [] }, uLut: { value: null }, uSky: { value: null }, uWear: { value: null },
  uShN: { value: null }, uShF: { value: null }, uShNm: { value: new T.Matrix4() }, uShFm: { value: new T.Matrix4() }, uShR: { value: new T.Vector4() },
  uHaze: { value: new T.Vector3() }, uTime: { value: 0 }, uPx: { value: 0.001 }, uEye: { value: new T.Vector3() }, uWind: { value: 1 }
}

export function setLight (pk, sky, wear) {
  const L = pk.head.light; U.uSunDir.value.fromArray(L.dir); U.uSunCol.value.fromArray(L.sun); U.uSH.value = L.sh.map(v => new T.Vector3(...v))
  const a = pk.arr('lut'); const h = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) h[i] = T.DataUtils.toHalfFloat(a[i] / 65535)
  const t = new T.Data3DTexture(h, L.lut, L.lut, L.lut); t.format = T.RGBAFormat; t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.uLut.value = t
  U.uSky.value = tex(sky, { aniso: 1 }); U.uSky.value.wrapT = T.ClampToEdgeWrapping; U.uWear.value = tex(wear, { aniso: 4 })
  U.uHaze.value.set(0.934, 0.880, 0.780)
}

// ---------------------------------------------------------------- общий кусок для всех шейдеров
export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform vec3 uSunDir, uSunCol, uSH[9], uHaze, uEye; uniform float uTime, uPx, uWind;
uniform sampler3D uLut; uniform sampler2D uSky, uWear; uniform sampler2DShadow uShN, uShF; uniform mat4 uShNm, uShFm; uniform vec4 uShR;
const float PI = 3.14159265;

vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(vec3(.04045), c)); }

// свет неба и отражённый свет земли, по нормали
vec3 skyLight(vec3 n) {
  return uSH[0] * .282095 + .488603 * (uSH[1] * n.y + uSH[2] * n.z + uSH[3] * n.x) + 1.092548 * (uSH[4] * n.x * n.y + uSH[5] * n.y * n.z + uSH[7] * n.x * n.z)
    + uSH[6] * (.315392 * (3. * n.z * n.z - 1.)) + uSH[8] * (.546274 * (n.x * n.x - n.y * n.y));
}

// Тени читаем через texture(), а не textureLod(): в Windows (Direct3D) второй вариант в вершинах не собирается.
// видно ли солнце: одна проба, для вершин
float sunAt(vec3 p) {
  vec3 q = (uShNm * vec4(p + uSunDir * .03, 1.)).xyz; vec2 e = abs(q.xy - .5);
  if (max(e.x, e.y) < .498) return texture(uShN, q);
  q = (uShFm * vec4(p + uSunDir * .30, 1.)).xyz; e = abs(q.xy - .5);
  return max(e.x, e.y) < .498 ? texture(uShF, q) : 1.;
}

// то же с мягким краем, для пикселей
float sunSoft(vec3 p, vec3 n) {
  vec3 q = (uShNm * vec4(p + n * .022 + uSunDir * .012, 1.)).xyz; vec2 e = abs(q.xy - .5); float s = 0.;
  if (max(e.x, e.y) < .495) {
#if TAPS > 4
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(uShN, vec3(q.xy + vec2(x, y) * uShR.xy, q.z)) * (x == 0 || y == 0 ? (x == y ? .2 : .125) : .075);
    return s;
#else
    vec2 r = uShR.xy * .7; return .25 * (texture(uShN, vec3(q.xy + r, q.z)) + texture(uShN, vec3(q.xy - r, q.z)) + texture(uShN, vec3(q.xy + vec2(r.x, -r.y), q.z)) + texture(uShN, vec3(q.xy + vec2(-r.x, r.y), q.z)));
#endif
  }
  q = (uShFm * vec4(p + n * .10 + uSunDir * .16, 1.)).xyz; e = abs(q.xy - .5); if (max(e.x, e.y) > .497) return 1.;
  vec2 r = uShR.zw * .7; return .25 * (texture(uShF, vec3(q.xy + r, q.z)) + texture(uShF, vec3(q.xy - r, q.z)) + texture(uShF, vec3(q.xy + vec2(r.x, -r.y), q.z)) + texture(uShF, vec3(q.xy + vec2(-r.x, r.y), q.z)));
}

vec2 skyUv(vec3 d) { float el = degrees(asin(clamp(d.y, -1., 1.))); return vec2(atan(d.x, -d.z) / (2. * PI) + .5, 1. - pow(clamp((el + 3.) / 93., 0., 1.), .625)); }

// яркость -> цвет на экране: та же таблица, что у картинок
vec3 tone(vec3 c) { vec3 t = clamp((log2(max(c, vec3(2.44140625e-4))) + 12.) / 17., 0., 1.); return textureLod(uLut, (t * 32. + .5) / 33., 0.).rgb; }

// дымка: дальнее уходит в цвет неба у горизонта
vec3 air(vec3 c, vec3 p) {
  vec3 v = p - uEye; float d = length(v), h = (1. - exp(-max(d - 60., 0.) / 620.)) * .88; if (h < .002) return c;
  vec3 s = textureLod(uSky, vec2(atan(v.x, -v.z) / (2. * PI) + .5, .83), 5.).rgb; return mix(c, mix(uHaze, s, .55), h);
}
`

const list = []

// Материал: рядом живёт его двойник для теней (только глубина) и число проб тени по режиму.
export function material (vert, frag, { uniforms = {}, defines = {}, side = T.DoubleSide, ...rest } = {}) {
  const make = d => new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...uniforms }, defines: { TAPS: 4, ...defines, ...d }, vertexShader: HEAD + vert, fragmentShader: HEAD + frag, side, ...rest })
  const m = make({}); const dm = make({ DEPTH: 1 }); dm.fragmentShader = 'precision highp float; out vec4 o; void main() { o = vec4(1.); }'; dm.alphaToCoverage = false; dm.colorWrite = false; m.userData.depth = dm; list.push(m); return m
}

export function setTaps (n) { for (const m of list) if (m.defines.TAPS !== n) { m.defines.TAPS = n; m.needsUpdate = true } }

// ---------------------------------------------------------------- небо
export function makeSky () {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  const m = new T.RawShaderMaterial({
    glslVersion: T.GLSL3, uniforms: { ...U, uInv: { value: new T.Matrix4() } }, depthWrite: false, defines: { TAPS: 4 },
    vertexShader: HEAD + 'in vec3 position; uniform mat4 uInv; out vec3 vD; void main() { vec4 a = uInv * vec4(position.xy, 1., 1.); vD = a.xyz / a.w - uEye; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: HEAD + 'in vec3 vD; out vec4 o; void main() { o = vec4(textureLod(uSky, skyUv(normalize(vD)), 0.).rgb, 1.); }'
  })
  const s = new T.Mesh(g, m); s.frustumCulled = false; s.renderOrder = 90; s.userData.noShadow = true
  s.onBeforeRender = (r, sc, cam) => { m.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); m.uniformsNeedUpdate = true }
  return s
}

// ---------------------------------------------------------------- карты теней: солнце стоит, поэтому считаем один раз
export class SunMap {
  constructor (size, name, matrix, radius) {
    const d = new T.DepthTexture(size, size, T.UnsignedShortType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter
    this.rt = new T.WebGLRenderTarget(size, size, { depthTexture: d, format: T.RedFormat, type: T.UnsignedByteType, generateMipmaps: false }); this.size = size; this.name = name; this.matrix = matrix; this.radius = radius
    this.cam = new T.OrthographicCamera(); U[name].value = d
  }

  render (renderer, scene, box, soft) {
    const c = this.cam; const mid = box.getCenter(new T.Vector3()); c.position.copy(mid).addScaledVector(U.uSunDir.value, 100); c.up.set(0, 1, 0); c.lookAt(mid); c.updateMatrixWorld()
    const b = new T.Box3(); const inv = c.matrixWorld.clone().invert(); const p = new T.Vector3()
    for (let i = 0; i < 8; i++) b.expandByPoint(p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv))
    c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = -b.max.z - 90; c.far = -b.min.z; c.updateProjectionMatrix(); c.matrixWorldInverse.copy(inv)
    const swap = []; const was = U[this.name].value; U[this.name].value = null
    scene.traverse(o => { if (!o.isMesh) return; if (o.userData.noShadow || !o.material.userData.depth) { if (o.visible) { swap.push([o, null]); o.visible = false } } else { swap.push([o, o.material]); o.material = o.material.userData.depth } })
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(null)
    for (const [o, m] of swap) if (m) o.material = m; else o.visible = true
    U[this.name].value = was
    U[this.matrix].value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(inv)
    const w = c.right - c.left; const h = c.top - c.bottom; const r = U.uShR.value; const k = this.radius; const tx = Math.max(soft / w, 1 / this.size); const ty = Math.max(soft / h, 1 / this.size); if (k === 0) { r.x = tx; r.y = ty } else { r.z = tx; r.w = ty }
  }
}

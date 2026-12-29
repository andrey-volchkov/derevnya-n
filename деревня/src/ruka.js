// Вещи, нарисованные мазками (prep/ruka.py): под мазками обычная сетка вещи, поверх неё мазки той же кистью, что трава и плетень, а под вещью тёмное мягкое пятно касания.
// Стоят на месте: strokes(вещи года) одной пачкой на участок. Двигаются или живут на странице (podvizh.js): own(имя), мазки едут за вещью.
import { DAB_F, DAB_V, Dabs, LAY, T, V, mat } from './core.js'

const FULL = 1e5; const FAR = [34, 52]      // с какого и до какого расстояния мазки тают: дальше хватает самой сетки. Крупный мазок (мельница) виден дальше мелкого
const HAND_V = DAB_V + /* glsl */`uniform sampler2D uSet; uniform mat4 uAt;
#ifdef IZBA
out vec3 vD, vW; out float vS2;
#endif
#ifdef PARAD
uniform vec4 uParad;
#endif
void main() { int i = dabId(); ivec2 t = ivec2((i & 255) * 4, i >> 8); vec4 iP = texelFetch(uSet, t, 0), iD = texelFetch(uSet, t + ivec2(1, 0), 0), iN = texelFetch(uSet, t + ivec2(2, 0), 0), iC = texelFetch(uSet, t + ivec2(3, 0), 0);
  mat3 R = mat3(uAt); vec3 A = (uAt * vec4(iP.xyz, 1.)).xyz, E = uEye - A; float d = length(E), g = 1. - smoothstep(${FAR[0]}., ${FAR[1]}., d / clamp(iN.w / .030, 1., 2.2)); vec3 X = normalize(R * iD.xyz), n = normalize(R * iN.xyz); E /= d; if (g < .02 || dot(n, E) < -.30) { none(); return; }
  float k = length(R[0]), code = floor(iC.a), ao = fract(iC.a) * 1.02, shine = mod(code, 8.) / 7., face = floor(code / 8.) / 7.; vec3 r = h13(iP.w * 531.7 + 3.); vec2 corner = dabCorner();
  float vis = sunSoft(A + n * .05 + vec3(0., .02, 0.), .05) * cloud(A.xz); vec3 c = iC.rgb * 1.10; if (uSnow > .001) c = mix(c, SNOW, sat(uSnow * 1.5 - r.y * .5) * smoothstep(.28, .52, n.y + (r.x - .5) * .10) * smoothstep(.25, .5, ao));
#ifdef PARAD
  c *= 1. - .34 * step(fract(r.z * 7.3), uParad.w * .42) * (1. - uParad.y) - .30 * uParad.y;      // первые капли на скатерти, потом вся мокрая (proezd.js)
#endif
  vec4 q = vec4(paint(c, n, vis, mix(.35, 1., ao), mix(vec2(.5), r.xy, .22), A), 0.);
  // блестящее ловит солнце и огонь: блик ложится целым мазком
  if (shine > .01) { vec3 m = reflect(-E, n); float b = pow(sat(dot(m, uSun)), 14.) * vis * sunny(); for (int j = 0; j < 4; j++) { if (j >= uFires) break; vec3 l = uFireP[j].xyz - A; b += pow(sat(dot(m, normalize(l))), 10.) * min(uFireP[j].w / (dot(l, l) + .2), 1.); } q.rgb = mix(q.rgb, vec3(1., .93, .78), sat(b * shine)); q.rgb = mix(q.rgb, dome(vec3(m.x, abs(m.y), m.z)), .16 * shine * smoothstep(-.1, .5, m.y)); }
  // у самого контура вещи мазок сужается, и край держит сама форма. Мазки, что нарочно повёрнуты к зрителю (дужка, ручка), не трогаем
  float w = iN.w * k * g * mix(mix(.30, 1., smoothstep(.02, .42, abs(dot(n, E)))), 1., step(.45, face)); vC = q;
#ifdef IZBA
  vD = paint(c, n, 1., mix(.35, 1., ao), mix(vec2(.5), r.xy, .22), A); vW = A + X * (corner.x * iD.w * k * g) + normalize(cross(n, X)) * (corner.y * w); vS2 = step(.02, dot(n, uSun));
#endif
  put(corner, A, X, n, iD.w * k * g, w, face, .004 + .010 * r.z, r.z, vec3(0.));
#ifdef IZBA
  gl_Position = sunk(gl_Position);
#endif
}`
// пустая изба (izba.js): полосы света из щелей ложатся поперёк мазков, поэтому там свет считает каждая точка, а не мазок целиком
const HAND_F = '#ifdef IZBA\nin vec3 vD, vW; in float vS2;\n#define LIT mix(vC.rgb, vD, crack(vW) * vS2)\n#else\n#define LIT vC.rgb\n#endif\n' + DAB_F.replace('vec3 c = vC.rgb', 'vec3 c = LIT').replace('void main() {', 'void main() {\n#ifdef IZBA\nif (hid(vW)) discard;\n#endif\n')
// пятно касания лежит на том, на чём стоит вещь, и темнит его. К глазу сдвинуто на пару сантиметров только по глубине, чтобы складка ткани его не съела
const SPOT_V = /* glsl */`uniform sampler2D uSet; uniform mat4 uAt; out vec2 vQ; out vec3 vP; out float vS;
void main() { int i = gl_VertexID >> 2, k = gl_VertexID & 3; ivec2 t = ivec2((i & 255) * 4, i >> 8); vec4 iP = texelFetch(uSet, t, 0), iD = texelFetch(uSet, t + ivec2(1, 0), 0), iN = texelFetch(uSet, t + ivec2(2, 0), 0), iC = texelFetch(uSet, t + ivec2(3, 0), 0);
  mat3 R = mat3(uAt); vec3 X = R * iD.xyz, N = R * iN.xyz, Y = cross(N, X) / max(length(N), .001); vQ = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.) * 1.5; vec3 P = (uAt * vec4(iP.xyz, 1.)).xyz + X * (vQ.x * iD.w) + Y * (vQ.y * iN.w); vP = P; vec3 E = uEye - P; float d = length(E); vS = iC.r * (1. - smoothstep(${FAR[0]}., ${FAR[1]}., d)); if (vS < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 near = projectionMatrix * viewMatrix * vec4(P + E / d * min(.030, d * .1), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); gl_Position.z = near.z / near.w * gl_Position.w;
#ifdef IZBA
  gl_Position = sunk(gl_Position);
#endif
}`
const SPOT_F = /* glsl */`in vec2 vQ; in vec3 vP; in float vS; out vec4 o; void main() {
#ifdef IZBA
  if (hid(vP)) discard;
#endif
  vec3 k = texture(uDaub, (vP.xz + vP.y * .7) / .62).rgb; float r = length(vQ) + (k.r - .5) * .16, a = (1. - smoothstep(.55, 1.48, r)) * vS; if (a < .01) discard; o = vec4(mix(vec3(1.), vec3(.13, .11, .17), a), 1.); }`
const DARKEN = { depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }

const p = V(0, 0, 0); const x = V(0, 0, 0); const n = V(0, 0, 0); const r = new T.Matrix3(); const linear = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92 })
/** мазки и пятна одной вещи, поставленной матрицей m */
function pour (pk, name, m, dabs, spots) {
  const D = pk.arr(name + '.d'); const C = pk.arr(name + '.k'); const S = pk.arr(name + '.t'); const half = pk.head.veshchi[name].half; const size = Math.hypot(m.elements[0], m.elements[1], m.elements[2]); r.setFromMatrix4(m); const q = i => D[i] / 32767
  for (let i = 0, j = 0; i < D.length; i += 12, j += 8) { p.set(q(i), q(i + 1), q(i + 2)).multiplyScalar(half).applyMatrix4(m); x.set(q(i + 4), q(i + 5), q(i + 6)).applyMatrix3(r).normalize(); n.set(q(i + 8), q(i + 9), q(i + 10)).applyMatrix3(r).normalize(); dabs.add(p.x, p.y, p.z, x.x, x.y, x.z, n.x, n.y, n.z, q(i + 7) * size, q(i + 11) * size, [linear[C[j]], linear[C[j + 1]], linear[C[j + 2]]], q(i + 3), C[j + 4] + C[j + 3] / 255 * 0.98) }
  for (let i = 0; i < S.length; i += 13) { p.set(S[i], S[i + 1], S[i + 2]).applyMatrix4(m); x.set(S[i + 4], S[i + 5], S[i + 6]).applyMatrix3(r).normalize(); n.set(S[i + 8], S[i + 9], S[i + 10]).applyMatrix3(r).normalize(); spots.add(p.x, p.y, p.z, x.x, x.y, x.z, n.x, n.y, n.z, S[i + 7] * size, S[i + 11] * size, [S[i + 12], 0, 0], S[i + 3]) }
}
const meshes = (dabs, spots, at, key) => { const u = t => ({ uSet: { value: t }, uAt: { value: at } }); return [...(dabs.p.length ? dabs.tiles(t => mat(HAND_V, HAND_F, { ...LAY, uniforms: u(t) }), 28, key) : []), ...(spots.p.length ? spots.tiles(t => mat(SPOT_V, SPOT_F, { ...DARKEN, uniforms: u(t) }), 61, key) : [])] }
export const drawn = (pk, name) => !!pk.head[name + '.d']
/** все расставленные вещи года (stand в veshchi.js), у которых есть мазки */
export function strokes (pk, all) {
  const out = []; let dabs = new Dabs(); let spots = new Dabs(); const flush = () => { out.push(...meshes(dabs, spots, new T.Matrix4(), (a, b) => Math.floor(a / 24) + ',' + Math.floor(b / 24))); dabs = new Dabs(); spots = new Dabs() }
  for (const o of all) if (drawn(pk, o.name)) { if (dabs.p.length / 4 + pk.arr(o.name + '.d').length / 12 > FULL) flush(); pour(pk, o.name, o.m, dabs, spots) } flush(); return out      // больше ста тысяч мазков в одну таблицу не помещается (LONG в core.js), остальные идут в следующую
}
/** одна подвижная вещь: at её матрица, мазки едут за ней. air: висит, пятна касания нет */
export function own (pk, name, at, air = false) { if (!drawn(pk, name)) return []; const dabs = new Dabs(); const spots = new Dabs(); pour(pk, name, new T.Matrix4(), dabs, spots); if (air) spots.p.length = 0; const list = meshes(dabs, spots, at, () => 0); for (const m of list) m.frustumCulled = false; return list }
/** вещь больше не нужна. Список граней мазка общий, его не трогаем */
export const wipe = list => { for (const m of list) { m.geometry.index = null; m.geometry.dispose(); m.material.uniforms.uSet.value.dispose(); m.material.dispose() } }

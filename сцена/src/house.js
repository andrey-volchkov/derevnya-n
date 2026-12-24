// Постройки, плетень, ветки: один материал на всё. Слой внизу (дерево), слой сверху (побелка, краска), износ между ними.
import * as T from 'three'
import { material } from './light.js'

const VERT = /* glsl */`
in vec3 position; in vec4 aN, aC0, aC1, aK; in vec2 aUv;
#ifdef INST
in mat4 instanceMatrix;
#endif
out vec3 vP, vO, vN; out vec2 vUv; out vec4 vC0, vC1; flat out vec4 vK; flat out float vSeed;
void main() {
  mat4 M = modelMatrix;
#ifdef INST
  M = modelMatrix * instanceMatrix;
#endif
  vec4 w = M * vec4(position, 1.); vP = w.xyz; vO = position; gl_Position = projectionMatrix * viewMatrix * w;
#ifndef DEPTH
  mat3 R = mat3(M); vN = normalize(R * (aN.xyz / vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2]))));
  vUv = aUv; vC0 = vec4(toLin(aC0.rgb), aC0.a); vC1 = vec4(toLin(aC1.rgb), aC1.a); vK = aK; vSeed = fract(M[3].x * .371 + M[3].z * .617);
#endif
}`

const FRAG = /* glsl */`
in vec3 vP, vO, vN; in vec2 vUv; in vec4 vC0, vC1; flat in vec4 vK; flat in float vSeed; out vec4 o;
uniform sampler2DArray uMatA, uMatN;
const vec2 TS[8] = vec2[8](vec2(.416667, 1.25), vec2(.416667, 1.25), vec2(.5), vec2(.416667, 1.25), vec2(.5), vec2(1.), vec2(.666667), vec2(1.));
void main() {
  vec3 toEye = uEye - vP, V = normalize(toEye), dp1 = dFdx(vP), dp2 = dFdy(vP), Ng = normalize(cross(dp1, dp2)); Ng *= dot(Ng, V) < 0. ? -1. : 1.;
  vec3 N = normalize(vN); if (dot(N, Ng) < 0.) N = -N;
  int l0 = int(vK.x + .5), l1 = int(vK.y + .5); vec2 u0 = vUv * TS[l0];
  vec3 alb = texture(uMatA, vec3(u0, float(l0))).rgb * vC0.rgb; vec3 nr = texture(uMatN, vec3(u0, float(l0))).rgb;
  vec3 wear = texture(uWear, vec2(vO.x + vO.z, vO.y + .37 * (vO.x - vO.z)) * .5 + vSeed).rgb; wear.rg = .5 + (wear.rg - .5) * .56; float rough = vK.z / 255. * nr.z;
  if (vC1.a > .001) {
    vec2 u1 = vUv * TS[l1]; float m = l1 == 2 ? 1. - smoothstep(.580, .665, wear.r + vC1.a - .5) : smoothstep(vC1.a - .05, vC1.a + .04, wear.g);
    vec3 a1 = texture(uMatA, vec3(u1, float(l1))).rgb * vC1.rgb, n1 = texture(uMatN, vec3(u1, float(l1))).rgb;
    alb = mix(alb * .92, a1, m) * (1. - .55 * m * (1. - m)); nr.xy = mix(nr.xy, l1 == 2 ? mix(nr.xy, n1.xy, .6) : n1.xy, m); rough = mix(.9, vK.z / 255. * n1.z, m);
  }
  alb *= .90 + .22 * wear.b; alb = alb * .95 + .020 * vec3(1., 1., 1.05);
  // рельеф фактуры
  vec2 du1 = dFdx(vUv), du2 = dFdy(vUv); vec3 b2 = cross(dp2, N), b1 = cross(N, dp1), Tn = b2 * du1.x + b1 * du2.x, Bn = b2 * du1.y + b1 * du2.y; float im = inversesqrt(max(max(dot(Tn, Tn), dot(Bn, Bn)), 1e-20));
  vec2 nm = nr.xy * 2. - 1.; vec3 Nb = normalize(Tn * im * nm.x + Bn * im * nm.y + N * sqrt(max(1. - dot(nm, nm), .04)));
  float nl = dot(Nb, uSunDir), vis = nl > 0. && dot(Ng, uSunDir) > -.15 ? sunSoft(vP, Ng) : 0.; float metal = vK.w / 255., occ = vC0.a;
  if (l0 == 6) { float fr = smoothstep(10., 50., length(toEye)); alb = mix(alb, vec3(.60, .42, .155), .55 * fr); vis = mix(vis, max(vis, .62), fr); occ = mix(occ, max(occ, .75), fr); }      // подкладка под соломой: издали просветы не должны чернеть
  vec3 E = uSunCol * (max(nl, 0.) * vis) + max(skyLight(Nb), 0.) * occ; vec3 c = alb * E * ((1. - metal) / PI);
  // блеск: стекло, краска, железо, позолота
  if (rough < .62 || metal > .1) {
    if (rough < .08) Nb = normalize(mix(N, Nb, .12));      // стекло гладкое, без ряби
    vec3 H = normalize(V + uSunDir), F0 = mix(vec3(.045), alb, metal); float a = rough * rough, nh = max(dot(Nb, H), 0.), d = nh * nh * (a * a - 1.) + 1., nv = max(dot(Nb, V), .02), k = (rough + 1.) * (rough + 1.) / 8.;
    float D = a * a / (PI * d * d), G = 1. / ((nv * (1. - k) + k) * (max(nl, .02) * (1. - k) + k)); vec3 F = F0 + (1. - F0) * pow(1. - max(dot(V, H), 0.), 5.); c += uSunCol * F * (min(D * G * .25, 40.) * max(nl, 0.) * vis);
    vec3 R = reflect(-V, Nb); vec3 Fe = F0 + (1. - F0) * pow(1. - nv, 5.) * (1. - rough); vec3 s = mix(vec3(.09, .10, .045), toLin(textureLod(uSky, skyUv(vec3(R.x, max(R.y, .0), R.z)), 2. + rough * 7.).rgb), smoothstep(-.12, .10, R.y)); c += s * Fe * (vC0.a * 1.15);
  }
  o = vec4(air(tone(c), vP), 1.);
}`

let shared = null
export function setTextures (matA, matN) { shared = { uMatA: { value: matA }, uMatN: { value: matN } } }
export const solidMaterial = inst => material(VERT, FRAG, { uniforms: shared, defines: inst ? { INST: 1 } : {} })

export function solidGeometry (pk, name) {
  const g = new T.BufferGeometry(); g.setAttribute('position', pk.attr(name + '.p')); g.setAttribute('aN', pk.attr(name + '.n')); g.setAttribute('aUv', pk.attr(name + '.uv')); g.setAttribute('aC0', pk.attr(name + '.c0')); g.setAttribute('aC1', pk.attr(name + '.c1')); g.setAttribute('aK', pk.attr(name + '.k'))
  g.setIndex(pk.attr(name + '.i')); g.computeBoundingSphere(); g.computeBoundingBox(); return g
}

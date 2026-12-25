// Дым паровоза на горизонте. Самого поезда не видно нигде и никогда (ТЗ): за полями на северо-востоке идёт чугунка на Курск, и над краем земли тянется полоса дыма.
// Клубы рождаются у трубы через равные метры пути, поднимаются, раздуваются и редеют. Всё считается от одного числа, сколько метров прошёл паровоз, поэтому в двух годах сразу дым один и тот же (chugunka.js).
//   const d = new Dym(scene); d.set(420, 1)      // прошёл 420 метров от левого края, дым во всю силу; 0: дыма нет
import { DAB_F, DAB_V, T, mat, quads, still } from './core.js'

const PUFFS = 88; const DABS = 15; const GAP = 9      // клубов в хвосте, мазков в клубе, метров между клубами
export const PACE = 24                                   // метров в секунду. Настоящий шёл вдвое тише, но тогда за полторы версты движения не видно
const FROM = [60, -62]; const AZ = 38 * Math.PI / 180; const FAR = 1150; const LEFT = 990      // ближе всего к деревне дорога подходит на северо-востоке; LEFT: сколько метров до этого места, когда паровоз трогается
export const LONG = 2100                                 // сколько метров он идёт от края до края

const V_ = DAB_V + /* glsl */`uniform vec3 uRun; uniform vec4 uRail; out float vFade;
void main() { vec2 corner = dabCorner(); int id = dabId(); float p = float(id / ${DABS}), q = float(id % ${DABS}), n = floor(uRun.x / ${GAP.toFixed(1)}) - p, back = uRun.x - n * ${GAP.toFixed(1)}, age = back / ${(PUFFS * GAP).toFixed(1)}; if (n < 0. || age >= 1. || uRun.y < .01) { none(); vFade = 0.; return; }
  vec3 a = h13(n * .371 + 1.7), r = h13(n * 1.13 + q * 7.31), z = h13(n * .77 + q * 3.17 + 11.); float grow = pow(age, .62), R = mix(5., 44., grow) * (.72 + .56 * a.x);
  // хвост отстаёт, поднимается и чуть ложится по ветру
  vec2 at = uRail.xy + uRail.zw * (uRun.x - back - ${LEFT}. + 34. * age * a.y); float up = uRun.z + mix(16., 150., 1. - exp(-age * 1.9)) * (.80 + .40 * a.z) + 9. * sin(n * .9 + age * 7.) * age;
  float u = r.x * 6.2832, c = r.y * 2. - 1., s = sqrt(1. - c * c); vec3 N = vec3(cos(u) * s, c, sin(u) * s), A = vec3(at.x, up, -at.y) + N * R * vec3(1.15, .62, 1.15) * pow(r.z, .4);
  vec3 E = normalize(uEye - A), X = normalize(cross(E, vec3(0., 1., 0.)) + vec3(0., (z.x - .42) * 1.1, 0.)); float day = smoothstep(.2, .9, uSkyC.g);
  // сам дым серо-сиреневый, край к солнцу тёплый. Дымки поверх почти нет: иначе за полторы версты он растворится весь
  vec3 lit = uSunC * pow(sat(dot(N, uSun) * .55 + .45), 1.6) + mix(uLowC, uSkyC, N.y * .5 + .5); vec3 alb = mix(vec3(.150, .125, .165), vec3(.30, .255, .30), grow) * (.82 + .36 * z.y); vec3 col = mix(alb * lit, airy(A - uEye), .18 + .34 * age);
  vC = vec4(toS(curve(col)), .06); vFade = uRun.y * smoothstep(0., .012, age) * pow(1. - age, 1.15); float l = R * mix(.62, .84, z.z); put(corner, A, X, E, l, l * .36, 1., 0., z.y, vec3(0.)); }`
const F_ = DAB_F.replace('in float vT, vS;', 'in float vT, vS, vFade;').replace('smoothstep(.22, .62, b.r)', 'smoothstep(.22, .9, b.r) * .62 * vFade')

export class Dym {
  constructor (scene) {
    const c = [FROM[0] + Math.sin(AZ) * FAR, FROM[1] + Math.cos(AZ) * FAR]; this.u = { uRun: { value: new T.Vector3(0, 0, 4) }, uRail: { value: new T.Vector4(...c, Math.cos(AZ), -Math.sin(AZ)) } }
    this.mesh = still(quads(PUFFS * DABS), mat(V_, F_, { transparent: true, depthWrite: false, uniforms: this.u }), 89); this.mesh.visible = false; scene.add(this.mesh)
  }
  set (s, k = 1) { this.u.uRun.value.x = s; this.u.uRun.value.y = k; this.mesh.visible = s > 0 && k > 0.01 && s < LONG + PUFFS * GAP }
  gone () { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}

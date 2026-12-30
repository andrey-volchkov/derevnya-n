// Деревня одного года, собранная из списка построек и карты, в утверждённом виде «ожившая живопись».
import { T, U, V, Dabs, LAY, Pass, TIP, TRI, clamp, col, data, depth, full, lin, links, mat, mirror, programs, rng, shadowMap, still, sunDir, target, tex } from './core.js'
import { Land, LAND, SOFT } from './land.js'
import { Crowns, SKY, Wattle, fluff, leafPaint, leafShade, meadow, naked, ripples, roof, setMat, sky, smoke, snowfall } from './strokes.js'
import { look as lookOf } from './years.js'
import { Zoo } from './zhivnost.js'
import { Sails, Wash, cut } from './veter.js'
import { freedom } from './melochi.js'
import { INN, glue, inn, lay } from './veshchi.js'
import { strokes } from './ruka.js'
import { standing } from './pamyat.js'
import { KINO, KINO_F, Siyanie } from './siyanie.js'
import { doroga, dust } from './doroga.js'
import { PARAD, SOIL_A, SOIL_B, SOIL_HEAD, WALL, WALL_HEAD } from './pobelka.js'

// Живая страница: чем управляет stranica.js. Одно на все годы, в обычной деревне всё выключено. uEdge: темнеют ли края картины, 1 да, в небе, в переходах и в фильме года 0 (main.js). uPen: чернила 0 светлые, 1 тёмные, для снега и неба. uNook: темнота в том углу картины, где лежат слова: середина, радиус, сила
export const PAGE = { uFocus: { value: new T.Vector4(0, 1, 0, 1) }, uWords: { value: null }, uInk: { value: new T.Vector4(0, 0.6, 0, 1) }, uPlace: { value: new T.Vector4(0, 0, 1, 1) }, uNook: { value: new T.Vector4(0, 0, 1, 0) }, uEdge: { value: 1 }, uPen: { value: 0 } }

// Насколько подробно рисуем. leaf и straw: насколько гуще кроны и крыши и предел густоты, near: до какого расстояния подробные фигуры и стволы,
// oil: крупность размывки краски, glass: чёткость отражения в пруду. Мельчат мазки земли, воды, плетней и неба в strokes.js.
const DETAIL = {
  smooth: { fine: 0, leaf: [1.3, 1], straw: [1.2, 0.96], near: 1, oil: 0.72, glass: 0.36 },
  beauty: { fine: 1, leaf: [3.2, 1.7], straw: [2.7, 1.7], near: 1.9, oil: 0.40, glass: 0.6 }
}
const CLIP = '\n#ifdef MIRROR\nif (vP.y < uClip) discard;\n#endif\n'
const GROUND_V = 'in vec3 position; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
const GROUND_F = LAND + SOFT + '\n#ifdef PARAD\n' + SOIL_HEAD + '#endif\nin vec3 vP; out vec4 o; void main() {' + CLIP + /* glsl */`
  float d = distance(vP, uEye); vec3 k = daub(vP.xz, d), a = tune(mapSoft(vP.xz + (k.rb - .5) * min(d * .05, 9.), 1.5)); vec3 n = normalize(slope(relief(vP.xz)) + vec3(0., .4, 0.)); float vis = sunSoft(vP + vec3(0., .12, 0.), .14) * cloud(vP.xz) * slopeSun(n);
#ifdef PARAD
  ${SOIL_A}
#endif
  vec3 c = icy(paint(a, n, vis, .95, mix(vec2(.5), k.rb, (1. - .5 * smoothstep(50., 140., d)) * (1. - .5 * uSnow)), vP), a, vP, k.rb);
#ifdef PARAD
  ${SOIL_B}
#endif
  o = vec4(c, 1.); }`
// постройки: цвет крупными мазками вдоль стены
const SOLID_V = 'in vec4 position, aN, aC; in vec2 aU; out vec3 vP, vN, vC; out vec2 vU; out float vA, vK; void main() { vec4 w = modelMatrix * vec4(position.xyz, 1.); vP = w.xyz; vN = aN.xyz; vC = toLin(aC.rgb); vA = aC.a; vU = aU * .002; vK = position.w * 32.767; gl_Position = projectionMatrix * viewMatrix * w; }'
export const SOLID_F = '\n#ifdef HOLE\nuniform vec4 uHole, uHoleN;\n#endif\n#ifdef PARAD\n' + WALL_HEAD + '#endif\nin vec3 vP, vN, vC; in vec2 vU; in float vA, vK; out vec4 o; void main() {' + CLIP + /* glsl */`
#ifdef IZBA
  if (hid(vP)) discard;
#endif
  vec3 n = normalize(vN), E = uEye - vP; if (dot(n, E) < 0.) n = -n; vec2 q = abs(n.y) > .75 ? vP.xz : vec2(abs(n.x) > abs(n.z) ? vP.z : vP.x, vP.y); vec3 k = texture(uDaub, q / 4.2).rgb; float g = dot(vC, vec3(.33)); vec3 a = mix(vec3(g), vC, 1.18) * vec3(1.16, 1.06, 1.) + vec3(.012, .009, .016);
  int m = int(vK + .5);
#ifdef HOLE
  { vec3 q = vP - uHole.xyz; float a = dot(q.xz, uHoleN.xy); if (abs(dot(q.xz, vec2(-uHoleN.y, uHoleN.x))) < uHoleN.z && abs(q.y) < uHoleN.w && a < 1.2 && (m == 4 ? a > -.2 : a > uHole.w)) discard; }
#endif
  float near = uFine * (1. - smoothstep(26., 80., length(E)));
  // вблизи у дерева видны волокна, трещины и сучки, у соломы под крышей стебли
  if (near > .01 && (m == 1 || m == 6)) { float f = near * (m == 1 ? 1. : .45); vec3 t = texture(uDaub, vU * vec2(.21, 1.7)).rgb; a *= 1. + f * ((t.r - .5) * .60 + (t.b - .5) * .30); a *= 1. - f * (.45 * smoothstep(.70, .88, vn(vU * vec2(1.3, 42.))) + .40 * smoothstep(.84, .94, vn(vU * vec2(3.1, 11.) + 17.))); }
#ifdef PARAD
  ${WALL}
#endif
  if (m == 3) a = mix(a, vec3(.26, .20, .125), .62);      // под верхними снопами видны нижние, а не чёрная дыра
  if (near > .01 && m == 3) a *= 1. + near * (vn(vec2((q.x + q.y * .2) * 26., q.y * 2.)) - .5) * .7;
  // торец бревна: серый от дождей, кольца, трещины от середины, по краю тёмная кора. vU здесь метры от сердцевины, поэтому и гранёное бревно выглядит круглым
  if (m == 2) {
    float r = length(vU), old = vn(vP.xz * 1.9 + vP.y * 2.7), w = atan(vU.y, vU.x), turn = vn(vec2(w * 1.4 + old * 9., old * 7.)); a = mix(vec3(.235, .195, .155), vec3(.36, .285, .20), old) * (.86 + .3 * k.r);
    a *= 1. - near * .30 * smoothstep(.1, .9, sin((r + turn * .012) * 390.)) * smoothstep(.012, .03, r); a *= 1. - .55 * near * smoothstep(.80, .93, vn(vec2(w * 3.2 + old * 40., r * 5.))) * smoothstep(.012, .05, r); a *= 1. - .62 * smoothstep(.088, .110, r + (turn - .5) * .014);
  }
  // дощатый фронтон: доски стоймя, каждая выгорела по-своему, между ними щели, под коньком слуховое оконце. vU здесь метры от середины и от низа
  if (m == 7) {
    float px = max(fwidth(vU.x), 1e-4), w = .24, b = floor(vU.x / w), e = (.5 - abs(fract(vU.x / w) - .5)) * w, h = h21(vec2(b, floor(vP.y * .1) + 3.)); vec3 t = vec3(vn(vec2(vU.x * 34. + b * 7., vU.y * 1.3)), vn(vec2(vU.x * 9. + b * 3., vU.y * .8 + 5.)), 0.);
    a *= (.62 + .62 * h) * (1. + (t.x - .5) * .38 + (t.y - .5) * .40); a = mix(a, a * vec3(1.16, .98, .80), step(.72, fract(h * 7.3))); a *= 1. - .62 * (1. - smoothstep(.008, .008 + max(.016, px), e)) * min(1., .05 / px); a *= mix(1., .62, smoothstep(.40, .0, vU.y));
    vec2 d = abs(vU - vec2(0., .74)) - vec2(.27, .30); float o = max(d.x, d.y); a = mix(a, vec3(.30, .255, .20) * (.8 + .4 * t.x), 1. - smoothstep(.085, .085 + px, o)); a = mix(a, vec3(.020, .017, .016), 1. - smoothstep(.0, px, o));
  }
  // крашеное дерево: краска выгорела и облезла, кое-где видно серую доску
  if (near > .01 && m == 6) { float peel = vn(vU * vec2(5., 38.)) * .6 + k.g * .55; a = mix(a, vec3(dot(a, vec3(.33))), .22) * (.80 + .4 * k.r); a = mix(a, vec3(.27, .24, .20), near * .75 * smoothstep(.70, .84, peel)); }
  // снег лежит на всём, что смотрит вверх и открыто небу
  float sn = uSnow > .001 && m != 4 && m != 8 ? sat(uSnow * 1.6 - k.b * .6) * smoothstep(.40, .62, n.y + (k.g - .5) * .3) * smoothstep(.22, .50, vA + (k.b - .5) * .25) : 0.; a = mix(a, SNOW * (.95 + .1 * k.r), sn); n = normalize(mix(n, vec3(0., 1., 0.), sn * .5));
  float vis = sunSoft(vP + n * .12, .07) * cloud(vP.xz); vec3 c = paint(a, n, vis, mix(.45, 1., vA), mix(vec2(.5), k.rb, .85 - .4 * sn), vP);
  if (near > .01 && m == 4) { vec3 R = reflect(-normalize(E), n); R.y = abs(R.y); c = mix(c, dome(R), near * (.28 + .5 * pow(1. - sat(dot(n, normalize(E))), 3.))); }      // в стёклах вечернее небо
  if (m == 4 && uLamp > .001 && abs(n.y) < .5) c = mix(c, vec3(1., .70, .30) * (.82 + .3 * k.g), uLamp);      // в избах зажгли лучину
  o = vec4(c, 1.); }`
// то, что повторяется много раз: фигуры, стволы, сердцевины крон. iT место и рост, iR поворот
const HERD = TIP + 'in vec4 iT; in vec2 iR; vec3 turn(vec3 p) { return vec3(p.x * iR.x + p.z * iR.y, p.y, p.z * iR.x - p.x * iR.y); }'
const FOLK_V = HERD + 'in vec3 position; in vec4 aN, aC; out vec3 vP, vN, vC; out vec2 vU; out float vA, vK; void main() { vP = turn(position) * iT.w + iT.xyz; vN = turn(aN.xyz); vC = toLin(aC.rgb) * 1.25; vA = 1.; vU = vec2(0.); vK = 0.; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }'
const WOOD_V = HERD + 'in vec3 position; in vec4 aN; in vec2 aA; uniform vec3 uBark; uniform float uBirch; out vec3 vP, vN, vC; out vec2 vU; out float vA, vK; void main() { vP = tip(turn(position) * iT.w + iT.xyz, iT.xyz); vN = tip(turn(aN.xyz) + iT.xyz, iT.xyz) - iT.xyz; vU = vec2(position.y * 1.6, atan(aN.x, aN.z) * .30); vK = 1. - uBirch; float s = step(.62, vn(vec2(position.y * 3.1, atan(aN.x, aN.z) * 1.4))) * uBirch; vC = uBark * (.7 + .6 * aA.x) * (1. - .75 * s); vA = aA.y * .8; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }'
const CORE_V = HERD + 'in vec3 position; in vec4 aN; uniform vec3 uTone; out vec3 vP, vN, vC; out float vA; void main() { vP = tip(turn(position) * .93 * iT.w + iT.xyz, iT.xyz); vN = tip(turn(aN.xyz) + iT.xyz, iT.xyz) - iT.xyz; vC = uTone; vA = 1.; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }'
const CORE_F = 'in vec3 vP, vN, vC; in float vA; out vec4 o;\n#ifdef SHED\nuniform float uShed;\n#endif\nvoid main() {' + CLIP + '\nif (distance(vP, uEye) < 2.8) discard;\n#ifdef SHED\nif (vn(vec2(vP.x * 1.3 + vP.y, vP.z * 1.3 - vP.y * .7) * 1.7) < uShed * 1.2 - .1) discard;\n#endif\nvec3 n = normalize(vN), k = texture(uDaub, vec2(vP.x + vP.z, vP.y) / 6.).rgb; o = vec4(paint(vC, n, sunAt(vP + n * .5) * .55 * cloud(vP.xz), .62, k.rb, vP), 1.); }'
const POND_V = 'in vec3 position; out vec3 vP; out vec4 vQ; void main() { vP = position; vQ = projectionMatrix * viewMatrix * vec4(position, 1.); gl_Position = vQ; }'
const POND_F = 'in vec3 vP; in vec4 vQ; out vec4 o; uniform sampler2D uMirror; uniform vec3 uDeep; uniform vec4 uKrugi[6]; void main() { vec2 u = vQ.xy / vQ.w * .5 + .5; if (uKrugi[0].w > 0.) for (int i = 0; i < 6; i++) { vec4 q = uKrugi[i]; if (q.w <= 0.) continue; vec2 d = vP.xz - q.xy, e = normalize(uEye.xz - vP.xz); float l = length(d), R = .62 * q.z + .02, f = q.w * exp(-.42 * q.z) * smoothstep(R + .05, R - .03, l) * smoothstep(-.1, .85, l / R) * cos((l - R) * 6.28 / (.20 + .075 * q.z)); d /= max(l, .02); u += vec2(.3 * (d.x * e.y - d.y * e.x), dot(d, e)) * f * .11; } vec3 k = daub(vP.xz * vec2(.35, 1.), distance(vP, uEye)), E = normalize(uEye - vP), r = vec3(0.); float still = 1. - uCalm * .72; for (int i = -2; i <= 2; i++) r += textureLod(uMirror, clamp(u + vec2((k.r - .5) * .012 * still, (float(i) * .009 + (k.b - .5) * .03) * still), .004, .996), 0.).rgb; o = vec4(mix(uDeep, r / 5., mix(mix(.42, .74, uCalm), mix(.92, .96, uCalm), pow(1. - sat(E.y), 3.))) * (.90 + .16 * mix(k.g, .5, uCalm * .6)), 1.); if (uMoist > 0.) o.rgb = mix(o.rgb, toS(curve(airy(-E))), mistTo(-E, distance(vP, uEye))); }'

// обработка картинки в два прохода. Первый: средний цвет и пестрота квадрата вокруг каждой точки. Девять сглаженных проб дают то же, что двадцать пять отдельных
// Живая страница (stranica.js): вблизи всё чётко, а дальше мазок крупнее. uFocus: до скольких метров чётко, с каких мазок самый крупный, насколько крупнее, яркость всей картины
const COARSE = /* glsl */`uniform sampler2D uDep, uLow; uniform mat4 uInv; uniform vec4 uFocus;
float coarse(vec2 u) { if (uFocus.z < .01) return 1.; vec4 h = uInv * vec4(vec3(u, textureLod(uDep, u, 0.).r) * 2. - 1., 1.); return 1. + uFocus.z * smoothstep(uFocus.x, uFocus.y, distance(h.xyz / h.w, uEye)); }
`
const HALF = 'uniform sampler2D uImg; uniform vec2 uStep; void main() { vec3 c = vec3(0.); for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) c += textureLod(uImg, vUv + vec2(x, y) * uStep, 0.).rgb; o = vec4(c * .25, 1.); }'
const BLOCK = COARSE + /* glsl */`uniform sampler2D uImg; uniform vec2 uStep;
void main() { vec3 m = vec3(0.), q = vec3(0.); float r = coarse(vUv), w = 0.; if (r > 1.2) { for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 u = vUv + vec2(x, y) * uStep * .86 * r; float f = max(1. - abs(coarse(u) - r) / (r * .22), .002); vec3 c = mix(textureLod(uImg, u, 0.).rgb, textureLod(uLow, u, 0.).rgb, sat(r * .5 - .6) * f); m += c * f; q += c * c * f; w += f; } m /= w; q = abs(q / w - m * m) + max(0., 14. - w) * .02; o = vec4(m, sat(log2(1. + 1400. * (q.r + q.g + q.b)) / 8.)); return; } for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 c = textureLod(uImg, vUv + vec2(x, y) * uStep * 1.72, 0.).rgb; m += c; q += c * c; } m /= 9.; q = abs(q / 9. - m * m); o = vec4(m, sat(log2(1. + 1400. * (q.r + q.g + q.b)) / 8.)); }`
const POST = COARSE + KINO_F + /* glsl */`uniform sampler2D uImg, uBlk, uNz, uWords; uniform vec2 uRes, uStep; uniform float uEdge, uPen; uniform vec4 uInk, uPlace, uNook;
vec3 px(vec2 u) { return textureLod(uImg, u, 0.).rgb; }
// второй: из четырёх квадратов вокруг точки берём самый ровный. Внутри мазка гладко, край мазка остаётся
vec3 oil(vec2 u, float r) { vec3 b = vec3(0.); float w = 0.; for (int s = 0; s < 4; s++) { vec2 g = u + vec2(s % 2 == 0 ? -2. : 2., s < 2 ? -2. : 2.) * uStep * r; vec4 k = textureLod(uBlk, g, 0.); float x = exp2(k.a * 8.) - 1., f = 1. / (1. + x * x * x); if (r > 1.2) f *= max(1. - abs(coarse(g) - r) / (r * .22), .0005); b += k.rgb * f; w += f; } return b / w; }
vec2 nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(uNz, (i + f + .5) / 64., 0.).rg - .5; }
vec2 wave(vec2 q) { return nz(q * 2.2) * 3.6; }
// неровность контура привязана к самим предметам, а не к экрану: при движении камеры край не плывёт
vec2 wobble(vec2 px1) { float z = 1.; for (int i = 0; i < 5; i++) z = min(z, textureLod(uDep, vUv + vec2(i == 1 ? 3. : i == 2 ? -3. : 0., i == 3 ? 3. : i == 4 ? -3. : 0.) * px1, 0.).r); vec4 h = uInv * vec4(vec3(vUv, z) * 2. - 1., 1.); vec3 P = h.xyz / h.w, d = P - uEye; float l = length(d); if (z > .99998) { d /= l; return wave(vec2(atan(d.x, -d.z), asin(d.y)) * 34.); }
  vec2 q = vec2(P.x * .8 - P.z * .6, P.y + (P.z * .8 + P.x * .6) * .6); float k = log2(max(l, .5) / 34.), f = floor(k), s = exp2(-f); return mix(wave(q * s), wave(q * s * .5 + 9.), smoothstep(.2, .8, k - f)); }
// лучи к освещённым местам: сколько пути взгляд проходит внутри столба света
vec3 beams(vec3 c) { vec4 h = uInv * vec4(vec3(vUv, textureLod(uDep, vUv, 0.).r) * 2. - 1., 1.); vec3 v = h.xyz / h.w - uEye; float L = min(length(v), 1200.), s = 0.; v = normalize(v);
  for (int i = 0; i < 4; i++) { vec4 q = uAsk[i]; float r = q.z * .92; if (q.w < .01) continue; vec3 C = vec3(q.x, uAskY[i], q.y), w = uEye - C, a = v - uRay * dot(v, uRay), b = w - uRay * dot(w, uRay); float A = max(dot(a, a), 1e-5), B = dot(a, b), D = B * B - A * (dot(b, b) - r * r); if (D <= 0.) continue; D = sqrt(D); float t0 = max((-B - D) / A, 0.), t1 = min((D - B) / A, L); if (t1 <= t0) continue;
    vec3 M = uEye + v * (t0 + t1) * .5 - C; float up = dot(M, uRay), side = dot(M, normalize(cross(uRay, v))) / r; float w1 = min((t1 - t0) * sqrt(A) / (2. * r), 1.); s += q.w * w1 * sqrt(w1) * smoothstep(-1., 8., up) * exp(-max(up, 0.) / (60. + r * 3.)) * (.55 + .9 * vn(vec2(side * 3.4 + float(i) * 9., up * .012 + uTime * .05))); }
  return c + (1. - c * .72) * vec3(1., .80, .47) * min(s, 1.4) * .46 * uBeam; }
// Чернила (chernila.js): слова проступают прямо в краске. В картинке слов: сама буква, насколько далеко она в своей фразе, буква с размытым краем, номер фразы. uInk: докуда дошло, мягкость края, видно ли, приглушить ли прежние
vec3 ink(vec3 c, vec2 g) { vec2 q = (vUv - uPlace.xy) / uPlace.zw; q.y = 1. - q.y; if (min(q.x, q.y) < 0. || max(q.x, q.y) > 1.) return c; vec4 t = texture(uWords, q); float fine = vn(g * .55), wide = vn(g * .075), n = fine * .45 + wide * .55, k = floor(t.a * 16. + .5) - 1., go = uInk.x - k; if (go <= 0. || t.b + t.r < .004) return c;
  float a = sat((sat(go) * (1. + uInk.y) - t.g) / uInk.y * 1.25 - n * .25), old = smoothstep(0., .8, go - 1.) * uInk.w; float body = smoothstep(1. - a * .86, 1.12 - a * .62, t.r * .74 + t.b * .30 + (fine - .5) * .10) * smoothstep(0., .25, a), damp = t.b * a * (1. - a) * .9;
  vec3 pen = mix(mix(vec3(.97, .925, .82), vec3(.90, .83, .69), wide) * (1. - .42 * old), mix(vec3(.13, .14, .21), vec3(.21, .20, .27), wide) + .30 * old, uPen) * (.94 + .10 * fine); return mix(c, pen, sat(body * .95 + damp * .30) * uInk.z); }
void main() { vec2 e = 1. / uRes; float sc = uRes.y / 1200., r = coarse(vUv); vec2 g = gl_FragCoord.xy / sc, u = vUv + wobble(sc * e) * sc * e * (1. - .4 * uFine) * (1. + (r - 1.) * .5); vec3 c = oil(u, r);
  // рельеф краски: свет ложится сбоку на край мазка
  vec3 W = vec3(.3, .59, .11); float a = dot(px(u + vec2(-1.3, 1.3) * sc * e), W), b = dot(px(u + vec2(1.3, -1.3) * sc * e), W); c *= 1. + clamp((b - a) * .55, -.10, .13) / (r * r);
  c = shine(c);
  // холст
  float t = sin(g.x * 1.9 + vn(g * .06) * 5.) * sin(g.y * 1.9 + vn(g * .06 + 9.) * 5.) * .5 + (h21(floor(gl_FragCoord.xy)) - .5) * .5; c *= 1. + .035 * t;
  vec2 v = vUv - .5; c *= 1. - .42 * uEdge * smoothstep(.30, .85, length(v * vec2(1.05, 1.))); float l = dot(c, W); c = mix(vec3(l), c, 1.14); c = mix(c, c * c * (3. - 2. * c), .32); c *= 1. - .13 * uGloom; if (uBeam > .001) c = beams(c); c = tone(c); c *= uFocus.w; if (uNook.w > .001) { vec2 q = (vUv - uNook.xy) * vec2(uRes.x / uRes.y, 1.) / uNook.z; c *= 1. - uNook.w * smoothstep(1.15, .25, length(q) + (vn(g * .012) - .5) * .25); } if (uInk.z > .001) c = ink(c, g); o = vec4(c, 1.); }`

// небо под мазками считаем один раз и дальше берём с готовой картинки. Пока оно меняется (nebo.js), каждый кадр пишем картинку помельче
const DOME = 'void main() { o = vec4(dome(normalize(vD)), 1.); }'
const vaults = []; let slot = 0; function heavens (renderer) { const make = (w, h) => { const rt = target(w, h, 0, false); rt.texture.wrapS = T.RepeatWrapping; return rt }; const full = make(2048, 768); const quick = make(768, 288); const pass = new Pass(SKY + 'void main() { float a = (vUv.x - .5) * 6.283185, e = vUv.y * 1.7208 - .15; o = vec4(toS(curve(heaven(vec3(sin(a) * cos(e), sin(e), -cos(a) * cos(e))))), 1.); }', {}); const paint = fast => { const rt = fast ? quick : full; pass.run(renderer, rt); U.uDome.value = rt.texture }; paint(false); return paint }

const geometry = (pk, key, extra = {}, count = 0) => { const g = new T.BufferGeometry(); g.setAttribute('position', pk.at(key + 'p')); g.setAttribute('aN', pk.at(key + 'n')); for (const [k, v] of Object.entries(extra)) g.setAttribute(k, pk.at(v)); const i = pk.at(key + 'i'); g.setIndex(count ? new T.BufferAttribute(i.array.slice(0, count * 3), 1) : i); return g }

// части картинки, которые проверка скорости прячет по одной, чтобы узнать цену каждой. Прячет камера: у каждой части свой слой
const PART = { 'трава': 1, 'листва': 2, 'дома': 3, 'люди': 4 }
const part = (name, list) => { for (const m of list) m.layers.set(PART[name]); return list }

// голые ветки октября (pora.js перекрашивает их к зиме и к весне) и какой кусок земли накрывает тень солнца
const TWIGS = { oak: ['#3a2f2c', '#56473c', '#ffffff', 0], apple: ['#41362f', '#5e5044', '#ffffff', 0], willow: ['#463c30', '#6a5a42', '#ffffff', 0], birch: ['#4a3d38', '#6d5c54', '#ffffff', 0] }; const BOUNDS = new T.Box3(V(-150, -9, -240), V(155, 32, 130))
// мостки с лодкой против ивы на карте стоят в шести метрах от берега, посреди воды: подвигаем к нему. Две сваи от них попали в соседний двор, н3-1
const MOOR = [-0.6, 6.4]
function moor (pk) {
  const o = pk.head.objects.find(o => o.id === 'общее -1 -2'); if (!o || o.moored) return; o.moored = true; o.at = [o.at[0] + MOOR[0], o.at[1], o.at[2] - MOOR[1]]; const q = pk.head.objects.find(o => o.id === 'н3-1'); if (!q) return
  const P = pk.arr(q.id + '.p'); const a = pk.head[q.id + '.p'].c; const g = q.solid.half / 32767; const [x0, z0] = [0, 2].map(i => q.solid.mid[i] + q.at[i]); for (let i = 0; i < P.length; i += a) { const x = P[i] * g + x0; const z = P[i + 2] * g + z0; if (x > -34 && x < -31.5 && z > 62.5 && z < 64.5) { P[i] += Math.round(MOOR[0] / g); P[i + 2] -= Math.round(MOOR[1] / g) } }
}
// треугольник под дощатой крышей на карте гладкий и рыжий, как из картона. Находим его, говорим краске, что это доски (m == 7), и меряем его в метрах: от середины и от низа
const BOARD = [132, 119, 101]
function fronton (pk, o) {
  const k = o.id; const [P, N, C, W, I] = ['p', 'n', 'c', 'u', 'i'].map(n => pk.arr(`${k}.${n}`)); if (pk.head[k + '.p'].boards) return; pk.head[k + '.p'].boards = true; const g = o.solid.half / 32767; const [a, b] = [pk.head[k + '.p'].c, pk.head[k + '.n'].c]; const at = i => [P[i * a] * g, P[i * a + 1] * g, P[i * a + 2] * g]
  for (let i = 0; i < o.solid.n[0] * 3; i += 3) {
    const t = I[i]; if (P[t * a + 3] !== 1000 || Math.abs(N[t * b + 1]) > 9) continue; const ids = [t, I[i + 1], I[i + 2]].sort((x, y) => P[x * a + 1] - P[y * a + 1]); const [p, q, r] = ids.map(at); const wide = Math.hypot(q[0] - p[0], q[2] - p[2]); const tall = r[1] - p[1]
    if (Math.abs(p[1] - q[1]) > 0.06 || wide < 2.2 || wide > 10 || tall < 0.8 || Math.hypot((p[0] + q[0]) / 2 - r[0], (p[2] + q[2]) / 2 - r[2]) > 0.15) continue
    ids.forEach((v, j) => { P[v * a + 3] = 7000; W[v * 2] = [-250, 250, 0][j] * wide; W[v * 2 + 1] = j === 2 ? tall * 500 : 0; BOARD.forEach((c, n) => { C[v * 4 + n] = c }) })
    // конёк над ним был того же рыжего дерева
    for (let v = 0; v < C.length / 4; v++) if (P[v * a + 3] === 1000 && C[v * 4] > C[v * 4 + 2] * 1.7 && Math.abs(P[v * a + 1] * g - r[1]) < 0.45) BOARD.forEach((c, n) => { C[v * 4 + n] = c * 0.72 })
  }
}
// окна постройки: собираем точки стекла в кучки. Возвращает [{ at, n }], метры браузера, n: куда окно смотрит
function panes (pk, o) {
  const P = pk.arr(o.id + '.p'); const N = pk.arr(o.id + '.n'); const a = pk.head[o.id + '.p'].c; const b = pk.head[o.id + '.n'].c; const g = o.solid.half / 32767; const out = []; const at = [0, 1, 2].map(i => o.solid.mid[i] + o.at[i])
  for (let i = 0, k = 0; i < P.length; i += a, k += b) { if (Math.round(P[i + 3] / 1000) !== 4) continue; const p = V(P[i] * g + at[0], P[i + 1] * g + at[1], P[i + 2] * g + at[2]); let q = out.find(q => q.p.distanceToSquared(p) < 0.6); if (!q) out.push(q = { p, lo: p.clone(), hi: p.clone(), n: V(0, 0, 0) }); q.lo.min(p); q.hi.max(p); q.n.x += N[k]; q.n.y += N[k + 1]; q.n.z += N[k + 2] }
  return out.map(q => ({ at: q.lo.add(q.hi).multiplyScalar(0.5), n: q.n.setY(0).normalize() }))
}

/** краски неба этого года. to и k: на какую долю небо уже стало небом другого года (perehod.js) */
export function air (a, to = a, k = 0) { for (const [u, name] of [[U.uSkyD, 'day'], [U.uSkyE, 'eve']]) u.value.forEach((v, i) => v.set(...a[name][i]).lerp(TO.set(...to[name][i]), k)); U.uCover.value.set(a.cover[0] + (to.cover[0] - a.cover[0]) * k, a.cover[1] + (to.cover[1] - a.cover[1]) * k) }
const TO = new T.Vector3()

// постройка: вблизи все детали, дальше списки граней полегче. Точки у всех трёх общие
const FAR = [24, 70]
class Body {
  constructor (g, o, { n, mid, half }) { this.g = g; this.n = n; this.mid = V(...mid.map((c, i) => c + o.at[i])); this.r = half; this.now = 0; this.step(0) }
  range (k) { let from = 0; for (let i = 0; i < k; i++) from += this.n[i]; return [from * 3, this.n[k] * 3] }
  step (k) { this.now = k; this.g.setDrawRange(...this.range(k)) }
  part (k) { const g = new T.BufferGeometry(); for (const [a, b] of Object.entries(this.g.attributes)) g.setAttribute(a, b); g.setIndex(this.g.index); g.boundingSphere = this.g.boundingSphere; g.setDrawRange(...this.range(k)); return g }
  pick (eye, near) { const d = this.mid.distanceTo(eye) - this.r; const k = d < FAR[0] * near ? 0 : d < FAR[1] * near ? 1 : 2; if (k !== this.now) this.step(k) }
}

// стая одинаковых предметов: вблизи подробная сетка, вдали простая, за кадром не рисуются
class Herd {
  constructor (levels, list, mid, radius, material, order) {
    this.list = list.map(([x, y, z, rz, s]) => ({ at: [x, z, -y, s], r: [Math.cos(rz), Math.sin(rz)], ball: new T.Sphere(V(x, z + mid * s, -y), radius * s) })); this.levels = levels.map(([g, far]) => {
      const q = new T.InstancedBufferGeometry(); q.setIndex(g.index); for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); const at = new T.InstancedBufferAttribute(new Float32Array(list.length * 4), 4); const r = new T.InstancedBufferAttribute(new Float32Array(list.length * 2), 2); at.setUsage(T.DynamicDrawUsage); r.setUsage(T.DynamicDrawUsage); q.setAttribute('iT', at); q.setAttribute('iR', r); q.instanceCount = 0; const m = still(q, material, order); m.visible = false; return { m, at, r, far, key: '', ids: [] }
    })
  }
  put (l) { const key = l.ids.join(); if (key !== l.key) { l.key = key; l.ids.forEach((i, k) => { l.at.set(this.list[i].at, k * 4); l.r.set(this.list[i].r, k * 2) }); l.at.needsUpdate = l.r.needsUpdate = true; l.m.geometry.instanceCount = l.ids.length } l.m.visible = l.ids.length > 0 }
  pick (eye, frustum, near = 1) { for (const l of this.levels) l.ids.length = 0; this.list.forEach((t, i) => { if ((this.live && this.live[i] < 0.5) || !frustum.intersectsSphere(t.ball)) return; const d = t.ball.center.distanceTo(eye) - t.ball.radius; const l = this.levels.find((q, j) => d < (j < this.levels.length - 1 ? q.far * near : q.far)); if (l) l.ids.push(i) }); for (const l of this.levels) this.put(l) }
  all (level, material) { const h = new Herd([[this.levels[level].m.geometry, 1e9]], [], 0, 0, material, 10); h.list = this.list; const l = h.levels[0]; l.at.array = new Float32Array(this.list.length * 4); l.at.count = this.list.length; l.r.array = new Float32Array(this.list.length * 2); l.r.count = this.list.length; l.ids = this.list.map((_, i) => i); h.put(l); return l.m }
}

// всходы: цвета, шаг в ряду, мазков на кустик, насколько раскрыт, длина и ширина мазка
const SPROUT = [
  { tone: ['#5e9676', '#82b48c', '#4b8064'], step: 0.42, n: 5, open: 0.95, len: 0.15, wid: 0.075 }, { tone: ['#5c9a4a', '#7fb45e', '#4c8646'], step: 0.24, n: 3, open: 0.3, len: 0.15, wid: 0.028 },
  { tone: ['#4c7c3e', '#6d9a4c', '#7a5046'], step: 0.32, n: 4, open: 0.8, len: 0.13, wid: 0.055 }, { tone: ['#6aa048', '#8cbc5a', '#578c40'], step: 0.34, n: 4, open: 0.85, len: 0.14, wid: 0.06 },
  { tone: ['#5a9444', '#7cb054', '#48803c'], step: 0.2, n: 3, open: 0.35, len: 0.17, wid: 0.04 }
]
// к вечеру топят не в одной избе: к дымам с карты добавляем ещё, примерно у половины остальных изб
function smokes (head, share = 0.5) { const r = rng(9); const out = head.smoke.slice(); for (const [kind, x, y, , top] of head.boxes) if (kind === 'izba' && !out.some(q => Math.hypot(q[0] - x, q[1] - y) < 9) && r() < share) out.push([x, y, top - 0.2]); return out }
// дым идёт из самой трубы: труба это верх избы, поэтому ищем самые высокие точки её тела. bodies: [точки, место, размер]
function chimneys (list, head, bodies) {
  const huts = head.boxes.filter(b => b[0] === 'izba').map(([, x, y, , top, hu, hv, a]) => ({ x, y, top, r: Math.hypot(hu, hv), hu, hv, c: Math.cos(a), s: Math.sin(a), high: -1e9, pts: [] }))
  for (const { P, k, half, mid } of bodies) for (const h of huts) {
    if (Math.hypot(h.x - mid[0], h.y + mid[2]) > h.r + half * 1.5) continue; const g = half / 32767
    for (let i = 0; i < P.length; i += k) { const y = P[i + 1] * g + mid[1]; if (y < h.high - 0.12) continue; const u = P[i] * g + mid[0] - h.x; const v = -(P[i + 2] * g + mid[2]) - h.y; if (Math.abs(u * h.c + v * h.s) > h.hu || Math.abs(v * h.c - u * h.s) > h.hv) continue; if (y > h.high) h.high = y; h.pts.push([u + h.x, v + h.y, y]) }
  }
  // две трубы или труба и конёк одной высоты: берём кучку точек вокруг самой высокой
  for (const h of huts) { const near = h.pts.filter(q => q[2] > h.high - 0.12); const p = near.length ? [near.reduce((a, b) => b[2] > a[2] ? b : a)] : []; for (let i = 0; i < p.length; i++) for (const q of near) if (!p.includes(q) && Math.hypot(q[0] - p[i][0], q[1] - p[i][1]) < 0.6) p.push(q); const mid = k => { const v = p.map(q => q[k]); return (Math.min(...v) + Math.max(...v)) / 2 }; h.pipe = p.length ? [mid(0), mid(1), h.high - 0.1] : null }
  return list.map(q => { let best = null; let d = 6; for (const h of huts) { const e = Math.hypot(h.x - q[0], h.y - q[1]); if (h.pipe && e < d) { d = e; best = h.pipe } } return best || q })
}

export default async function village ({ renderer, scene, camera, year, pk, plants, rows, maps, dolls = true, mown = [], life = null, beasts = null, goods = null, things = [], trails = [], planted = [], pause = null, apart = false }) {
  // pause: деревню собирают, пока зритель смотрит в небо (perehod.js). Между делами отдаём кадр, а небо и снегопад не трогаем: ими управляет переход.
  // apart: прежний год всё это время в кадре и останется там до конца перехода (oblet.js), поэтому небо и погода у нового сразу свои
  const rest = async () => { if (pause) await pause() }
  const look = lookOf(year); const L = look.light; const v = a => V(...a); U.uSun.value.copy(sunDir(...look.sun)); U.uSunC.value = v(L.sun); U.uSkyC.value = v(L.sky); U.uLowC.value = v(L.low); U.uHazeA.value = v(L.hazeFar); U.uHazeB.value = v(L.hazeSun); U.uHaze.value = v(L.haze); U.uShade.value = L.shade; U.uCalm.value = look.calm || 0; U.uSail.value.set(...L.clouds); if (look.mist && !apart) U.uMist.value.set(...look.mist, 0)
  U.uSnow.value = look.winter ? 1 : 0; U.uEarth.value.set(...look.earth); U.uLamp.value = 0; if (!pause || apart) { U.uEve.value = 0; U.uFall.value = look.fall || 0; U.uPetal.value = look.petal || 0; U.uDawn.value.copy(U.uSun.value); air(look.air) }
  U.uBrush.value ??= tex(maps.brush, { wrap: T.ClampToEdgeWrapping, aniso: 4 }); U.uDaub.value ??= tex(maps.daub); U.uFluff.value ??= fluff()      // одни на все годы
  const land = new Land(pk); if (look.winter) land.freeze(); for (const [kind, x, y, s, a] of planted) (pk.head.trees[kind] ??= []).push([x, y, land.height(x, -y), s, a]); await rest(); land.mow(mown); for (const q of look.bald || []) land.sow(...q); const mills = life?.mills || []; if (mills.length) things = [...things, ...mills.map(q => ['melnitsa', ...q.at, q.face, q.size || 1])]; const laid = things.length ? lay(goods, land, things) : null; if (laid) pk.head.boxes.push(...laid.boxes); for (const [x, y, u, v, a] of trails) land.trample(x, y, u * 0.8, v * 0.8, a, 0); if (dust(year).length) trails = [...dust(year), ...trails]; const dirt = doroga(land, year, look, trails.length ? land.soil(maps.near, trails) : maps.near); const G = land.uniforms(laid || trails.length ? land.soil(maps.near, [...(laid ? laid.spots : []), ...trails]) : maps.near, maps.far, look.rich, look.green); const bare = [...(laid ? laid.spots : []), ...trails]; const wear = spots => { const old = G.uGn.value; G.uGn.value = tex(land.soil(maps.near, [...bare, ...spots]), { wrap: T.ClampToEdgeWrapping }); old.dispose(); land.crops.needsUpdate = true }; const shade = new T.Scene(); const glass = new T.Scene(); const picks = []; const add = (...m) => scene.add(...m); await rest()

  // ---- земля
  const fresh = look.proezd ? { defines: { PARAD: 1 }, uniforms: PARAD } : {}; const ground = await land.meshes(mat(GROUND_V, GROUND_F, { ...fresh, uniforms: { ...G, ...fresh.uniforms } }), 0.08, rest); await rest(); add(...ground); const groundM = mirror(GROUND_V, GROUND_F, { uniforms: G }); for (const g of ground) glass.add(still(g.geometry, groundM, 60))
  const grass = meadow(land, G, look); add(...part('трава', grass.map(r => r.m))); if (dirt) add(...part('трава', dirt.list)); await rest()

  // ---- постройки: идём по списку, берём те, что стоят в этом году, и ставим их готовые тела
  moor(pk)
  const here = rows.filter(r => !mills.some(q => q.id === r.id) && r['обычно'] && (r['с'] || 0) <= year && (r['по'] === null || year <= r['по'])); const model = new Map(pk.head.objects.map(o => [o.id, o])); const lost = here.filter(r => !model.has(r.id)); const bare_ = lost.filter(r => !/^(колодец|забор)$/.test(r['место'])); if (bare_.length) console.warn('Нет тел для построек:', bare_.map(r => r.id).join(', '))
  const solid = mat(SOLID_V, SOLID_F, fresh); const solidM = mat(SOLID_V, SOLID_F, { ...fresh, defines: { ...fresh.defines, MIRROR: 1 } }); const solidS = depth(SOLID_V); const roofs = []; const bodies = []; const homes = []; const sails = []
  // что в этом году живое, то из готового тела вынимаем: неподвижное бельё, столбы остаются. Мельница из карты была коробкой с крышей домиком, вместо неё стоит вещь melnitsa
  const alive = (g, o) => {
    const { half, mid } = o.solid
    for (const { bare, from: [x0, y0], to: [x1, y1] } of life.wash?.lines || []) { if (!bare || Math.hypot((x0 + x1) / 2 - mid[0] - o.at[0], (y0 + y1) / 2 + mid[2] + o.at[2]) > half * 1.5) continue; const L = Math.hypot(x1 - x0, y1 - y0); const c = (x1 - x0) / L; const s = (y1 - y0) / L; const g0 = land.height(x0, -y0); cut(g, o, (x, y, z) => { const u = (x - x0) * c + (-z - y0) * s; const v = -(x - x0) * s + (-z - y0) * c; return Math.abs(v) < 0.3 && u > 0.09 && u < L - 0.09 && y > g0 + 0.35 && y < g0 + 2.6 }) } }
  const stand = (g, o, dark = true, paint = solid) => {
    const all = []; const body = new Body(g, o, o.solid); bodies.push(body); for (const [s, m, step] of [[scene, paint, 0], [glass, solidM, 2], ...(dark ? [[shade, solidS, 0]] : [])]) { const q = still(step || s === shade ? body.part(step) : g, m, 10); q.frustumCulled = true; q.matrix.makeScale(o.solid.half, o.solid.half, o.solid.half).setPosition(...o.solid.mid.map((c, i) => c + o.at[i])); q.matrixWorldNeedsUpdate = true; if (s === scene) { part('дома', [q]); homes.push({ id: o.id, body, mesh: q }) } if (s !== shade) all.push(q); s.add(q) } return all
  }
  // тела с чертой в имени меняет рассказ: «церковь/ветхая», «церковь/роспись»; что стоит сначала, говорит pamyat.js, standing
  const looks = new Map(); const show = id => { const [what] = id.split('/'); for (const [k, l] of looks) if (k.split('/')[0] === what) for (const m of l) m.visible = k === id }
  let turn = 0; for (const o of [...here.map(r => model.get(r.id)).filter(Boolean), ...pk.head.objects.filter(o => o.id.includes('/') || o.id.startsWith('общее'))]) {
    if (++turn % 6 === 0) await rest()
    const key = o.id; if (o.solid) { fronton(pk, o); const g = geometry(pk, key + '.', { aC: key + '.c', aU: key + '.u' }); g.boundingSphere = new T.Sphere(V(0, 0, 0), 1.74); if (life) alive(g, o); if (o.id === INN.id) cut(g, o, (x, y, z) => inn(x, -z)); const l = stand(g, o, !key.includes('/') || standing(year).includes(key)); if (key.includes('/')) looks.set(key, l) }
    if (o.straw) { const r = roof(pk, key, o); roofs.push(r); add(...part('дома', [r.m])); looks.get(key)?.push(r.m) }
  }
  if (looks.size) for (const id of standing(year)) show(id)
  await rest(); if (laid) for (const o of glue(goods, laid.all, land)) { stand(o.g, o); if (++turn % 3 === 0) await rest() }
  laid?.all.filter(o => o.name === 'melnitsa').forEach((o, i) => sails.push(new Sails(goods, o.m, mills[i], SOLID_F))); const hand = laid ? strokes(goods, laid.all) : []; if (hand.length) add(...hand)      // мазки на вещах и пятна касания под ними

  // бельё, половики и крылья мельниц: их шевелит ветер, поэтому они отдельно от построек
  if (life) { const wash = new Wash(land, life.wash || {}, pk.head.fence).meshes(SOLID_F, depth); if (wash) { add(...part('дома', [wash.main])); shade.add(wash.shade); glass.add(wash.glass) } if (sails.length) { add(...part('дома', sails.map(q => q.main)), ...sails.flatMap(q => q.hand)); glass.add(...sails.map(q => q.glass)) } } await rest()

  // ---- плетни
  const fence = new Wattle(pk.head.fence); const fences = [fence]; add(...fence.draws.map(b => b.m)); shade.add(fence.all())

  // ---- грядки: всходы рядами по тёмной земле. Капуста, лук, свёкла, репа, конопля
  const r = rng(5); const cell = q => (x, z) => Math.floor(x / q) * 1000 + Math.floor(z / q); const beds = new Dabs()
  for (const [n, [cx, cy, rz, hu, hv, kind]] of pk.head.beds.entries()) {
    const f = SPROUT[kind === 'hemp' ? 4 : n % 4]; const c = Math.cos(rz); const s = Math.sin(rz); const tone = f.tone.map(lin)
    for (let u = 0.2375 + Math.ceil((-hu + 0.12 - 0.2375) / 0.95) * 0.95; u < hu - 0.12; u += 0.95) for (let v = -hv + 0.2; v < hv - 0.15; v += f.step) {
      if (r() < 0.06) continue; const a = u + (r() - 0.5) * 0.1; const b = v + (r() - 0.5) * 0.08; const x = cx + c * a - s * b; const z = -(cy + s * a + c * b); const y = land.height(x, z) + 0.05; const g = 0.8 + 0.4 * r()
      for (let j = 0; j < f.n; j++) { const q = (j + r() * 0.6) / f.n * 6.283; const X = [Math.cos(q) * f.open, 1 - 0.55 * f.open, Math.sin(q) * f.open]; const l = f.len * g; beds.add(x + X[0] * l * 0.8, y + X[1] * l * 0.8, z + X[2] * l * 0.8, ...X, 0.1, 0.9, 0.3, l, f.wid * g, tone[Math.floor(r() * 3)], r(), 0.75 + 0.25 * r()) }
    }
  }
  if (beds.p.length && !look.winter && !look.seasons) add(...beds.tiles(setMat(0.9, 0.3), 26, cell(64)))

  // ---- деревья: ствол, тёмная сердцевина, мазки листвы
  // look.seasons: год, где осень на глазах сменяется зимой (pora.js). Тогда у каждого дерева две кроны, лист и голые ветки под ним, а live говорит, стоит ли ещё само дерево
  const crowns = []; const groves = []; const BARK = { oak: '#5d4c3c', apple: '#6d5d4b', willow: '#6e604c', birch: '#ddd8ca' }
  const plant = (name, list, grove = false) => {
    const k = name.replace(/\d/, ''); const I = plants.head.kinds[name]; const K = name + '.'; const place = list.map(([x, y, z, s, rz]) => [x, y, z, rz, s]); const leaf = new Crowns(plants, name, list, look); const turns = !!look.seasons; const twig = turns ? new Crowns(plants, name, list, { ...look, bare: true, bud: null, shed: null, leaves: TWIGS }) : null; const defines = turns ? { SHED: 1 } : {}; const tone = col(look.leaves[k][0]).lerp(col(look.leaves[k][1]), 0.22); const bark = { uBark: { value: col(BARK[k]) }, uBirch: { value: k === 'birch' ? 1 : 0 } }; const ball = [I.oval[1], Math.hypot(I.oval[3], I.oval[4]) * 1.1]
    const g = f => geometry(plants, K + 'w', { aA: K + 'wa' }, Math.ceil(I.wood * f)); const wood = new Herd([[g(1), 55], [g(0.3), 130], [g(0.1), 420]], place, I.oval[1] * 0.6, I.ps, mat(WOOD_V, SOLID_F, { uniforms: bark }), 12); const coreU = { uTone: { value: tone }, ...(turns ? { uShed: leaf.u.uShed } : {}) }
    const core = new Herd([[geometry(plants, K + 'b'), 60], [geometry(plants, K + 'f'), 1e9]], place, ...ball, mat(CORE_V, CORE_F, { uniforms: coreU, defines }), 24); crowns.push(leaf, ...(twig ? [twig] : [])); picks.push(wood, core); const live = turns ? new Float32Array(list.length).fill(1) : null; for (const q of [wood, core, leaf, twig]) if (q && live) q.live = live; if (twig) { leaf.dense = () => leaf.u.uShed.value > 1 ? 0 : 1; twig.dense = () => 0.25 + 0.75 * Math.min(1, leaf.u.uShed.value * 1.3) }      // сквозь густой лист веток почти не видно, а облетевший лист считать незачем
    add(...wood.levels.map(l => l.m), ...part('листва', [...naked(look, k) ? [] : core.levels.map(l => l.m), ...leaf.draws.map(b => b.m), ...(twig ? twig.draws.map(b => b.m) : [])])); const dark = { wood: [wood.all(naked(look, k) || turns ? 0 : 1, depth(WOOD_V, { uniforms: bark }))], leaf: leaf.all(0.3, leafShade), twig: twig ? twig.all(0.3, leafShade) : [], core: naked(look, k) ? [] : [core.all(1, depth(CORE_V, { uniforms: coreU }))] }; for (const l of Object.values(dark)) if (l.length) shade.add(...l)
    const plain = plants.has(K + 'mp'); const wet = look.winter ? [] : [...naked(look, k) ? [] : [plain ? new Herd([[geometry(plants, K + 'm'), 1e9]], place, ...ball, mirror(CORE_V, CORE_F, { uniforms: coreU, defines }), 10).all(0, mirror(CORE_V, CORE_F, { uniforms: coreU, defines })) : core.all(1, mirror(CORE_V, CORE_F, { uniforms: coreU, defines }))], ...leaf.all(Math.min(0.1, 260 / I.n), u => leafPaint(mirror, u))]; if (wet.length) glass.add(...wet); const q = { k, list, grove, live, leaf, twig, core: coreU, dark, wet }; groves.push(q); return q
  }
  for (const [name, list] of Object.entries(pk.head.trees)) { await rest(); plant(name, list) }
  for (const [name, list] of Object.entries(pk.head.grove || {})) { await rest(); plant(name, list, true) }

  // ---- скотина и птица: живые, если для года есть список мелочей, иначе простыми фигурами; люди фигурами, пока для года нет настоящих (dolls)
  await rest(); const zoo = life && beasts ? new Zoo(beasts, land, pk.head.figures, life, freedom(pk.head)) : null; if (zoo) { add(...part('люди', zoo.meshes)); for (const m of zoo.shades()) shade.add(m); for (const m of zoo.mirrors) glass.add(m) }
  const folk = mat(FOLK_V, SOLID_F); const folkS = depth(FOLK_V); const folkM = mirror(FOLK_V, SOLID_F); for (const [name, list] of Object.entries(pk.head.figures)) { if (/^man/.test(name) ? !dolls : zoo) continue; const k = 'fig.' + name; const h = new Herd([[geometry(pk, k + '.', { aC: k + '.c' }), 55], [geometry(pk, k + '.far.', { aC: k + '.far.c' }), 330]], list, 0.9, 1.6, folk, 14); picks.push(h); add(...h.levels.map(l => l.m)); shade.add(h.all(0, folkS)); if (/goose|horse|man|cow/.test(name)) glass.add(h.all(1, folkM)) }

  // ---- дальний лес: по пять крупных мазков на дерево
  await rest(); const wood = new Dabs(); const F = pk.arr('forest'); const [dark, mid, top] = (look.forest || look.leaves.oak).slice(0, 3).map(lin); const mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t)
  for (let i = 0; i < F.length; i += 4) { const s = F[i + 3] * 6.4; const g = mix(mix(dark, mid, 0.25), mid, r()); for (let j = 0; j < 5; j++) { const a = r() * 6.28; const q = r() * 0.5; wood.add(F[i] + Math.cos(a) * s * q, F[i + 1] + s * (0.45 + 0.75 * r() * (1 - q)), F[i + 2] + Math.sin(a) * s * q, Math.cos(a) * 0.8, r() - 0.5, Math.sin(a) * 0.8, 0, 0.8, 0.6, s * (0.42 + 0.2 * r()), s * 0.26, r() > 0.8 ? mix(g, top, 0.5) : g, r(), 0.8) } }
  const woods = wood.tiles(setMat(0.9, 0.1), 48, (x, z) => Math.floor((Math.atan2(x, z) + Math.PI) * 2.2) * 10 + (Math.hypot(x, z) > 700 ? 1 : 0)); add(...woods); for (const m of woods) { const q = still(m.geometry, m.material, 48); q.frustumCulled = true; glass.add(q) }

  // ---- небо и дым
  await rest(); if (apart) slot = 1 - slot; const dome = vaults[slot] || (vaults[slot] = heavens(renderer)); if (apart) dome(false); const flakes = snowfall(); add(flakes.m); let stale = ''; const vault = sky(); add(full(DOME, {}, 70), vault.m, smoke(chimneys(smokes(pk.head, look.smoke ?? (look.winter ? 1 : 0.5)), pk.head, pk.head.objects.filter(o => o.solid && model.has(o.id)).map(o => ({ P: pk.arr(o.id + '.p'), k: pk.head[o.id + '.p'].c, half: o.solid.half, mid: o.solid.mid.map((c, i) => c + o.at[i]) }))))); glass.add(full(DOME, {}, 70)); await rest()

  // ---- пруд: отражение рисуем отдельно и мельче, а вода берёт из него цвет мазками
  const shine = target(512, 320, 0); const water = { uMirror: { value: shine.texture }, uDeep: { value: V(0.17, 0.21, 0.17) } }; const pond = land.pond; const wp = []; for (const [y0, y1, x0, x1] of pond) wp.push(x0 - 3, land.water, -y0, x1 + 3, land.water, -y0, x1 + 3, land.water, -y1, x0 - 3, land.water, -y0, x1 + 3, land.water, -y1, x0 - 3, land.water, -y1); const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(new Float32Array(wp), 3)); const lake = still(pg, mat(POND_V, POND_F, { uniforms: water }), 58); add(lake); const waves = ripples(land, G, water); add(...waves.map(w => w.m))
  // какой кусок экрана занимает вода. Ищем её по рельефу полосами по шесть метров: кроме пруда, она есть и на дне оврага.
  // Каждую полосу проецируем на экран и обрезаем по его краям. Пусто: воды не видно, отражение не нужно
  const strips = []; const wide = f => k => Math[f](k / 64) * 64; const [low, high] = [wide('floor'), wide('ceil')]; const Z = [low(-Math.max(...pond.map(q => q[1]))), high(-Math.min(...pond.map(q => q[0])))]; const X = [low(Math.min(...pond.map(q => q[2])) - 3), high(Math.max(...pond.map(q => q[3])) + 3)]
  const wetAt = (x, z) => { for (let i = 0; i <= 6; i += 2) for (let j = 0; j <= 6; j += 2) if (land.height(x + i, z + j) < land.water + 0.1) return true; return false }
  if (!land.ice) for (let z = Z[0]; z < Z[1]; z += 6) for (let x = X[0], from = null; x <= X[1] + 6; x += 6) { const on = x <= X[1] && wetAt(x, z); if (on && from === null) from = x; if (!on && from !== null) { strips.push([[from - 1, z - 1], [x + 1, z - 1], [x + 1, z + 7], [from - 1, z + 7]].map(([a, b]) => new T.Vector4(a, land.water, b, 1))); from = null } }
  const EDGES = [q => q[3] + q[0], q => q[3] - q[0], q => q[3] + q[1], q => q[3] - q[1], q => q[3] + q[2]]; const spot = [0, 0, 0, 0]; const corner4 = new T.Vector4()
  const lakeOnScreen = () => {
    spot[0] = spot[1] = 1; spot[2] = spot[3] = -1
    for (const s of strips) {
      let p = s.map(c => corner4.copy(c).applyMatrix4(VP).toArray())
      for (const e of EDGES) { const out = []; for (let i = 0; i < p.length; i++) { const a = p[i]; const b = p[(i + 1) % p.length]; const ea = e(a); const eb = e(b); if (ea >= 0) out.push(a); if (ea >= 0 !== eb >= 0) out.push(a.map((v, k) => v + (b[k] - v) * ea / (ea - eb))) } p = out; if (!p.length) break }
      for (const [x, y, , w] of p) { const k = 1 / Math.max(w, 1e-6); spot[0] = Math.min(spot[0], x * k); spot[1] = Math.min(spot[1], y * k); spot[2] = Math.max(spot[2], x * k); spot[3] = Math.max(spot[3], y * k) }
    }
    return spot[2] > spot[0] && spot[3] > spot[1]
  }
  // отражение рисуем только в этом куске, с запасом на рябь: она берёт цвет чуть в стороне
  const crop = () => { const W = shine.width; const H = shine.height; const x0 = Math.max(0, Math.floor((spot[0] * 0.5 + 0.485) * W) - 2); const y0 = Math.max(0, Math.floor((spot[1] * 0.5 + 0.455) * H) - 2); const x1 = Math.min(W, Math.ceil((spot[2] * 0.5 + 0.515) * W) + 2); const y1 = Math.min(H, Math.ceil((spot[3] * 0.5 + 0.545) * H) + 2); shine.scissor.set(x0, y0, x1 - x0, y1 - y0); shine.scissorTest = true }
  const flipped = new T.PerspectiveCamera(); flipped.matrixAutoUpdate = flipped.matrixWorldAutoUpdate = false; const turnOver = new T.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * land.water, 0, 0, 1, 0, 0, 0, 0, 1); U.uClip.value = land.water - 0.02

  // ---- тень солнца, один раз
  await rest()
  const sh = await shadowMap(renderer, shade, BOUNDS, 4096, pause); let west = null; const spent = () => { shade.traverse(o => { if (o.isMesh) o.material.dispose() }); shade.clear() }; if (!look.seasons && !look.west && !look.proezd) spent(); await rest()

  let rt = null; let half = null; const rn = rng(1); const noiseT = data(new Uint8Array(64 * 64 * 4).map(() => rn() * 256), 64, 64, { filter: T.LinearFilter, wrap: T.RepeatWrapping })
  const step = { value: new T.Vector2() }; const lens = { uDep: { value: null }, uLow: { value: null }, uInv: { value: new T.Matrix4() }, uFocus: PAGE.uFocus }; const less = new Pass(HALF, { uImg: { value: null }, uStep: { value: new T.Vector2() } }); let small = null; const block = new Pass(BLOCK, { ...lens, uImg: { value: null }, uStep: step }); const post = new Pass(POST, { ...lens, ...PAGE, ...KINO, uImg: { value: null }, uBlk: { value: null }, uNz: { value: noiseT }, uRes: { value: new T.Vector2() }, uStep: step })
  const glow = new Siyanie(); const frustum = new T.Frustum(); const VP = new T.Matrix4(); let lush = 1; const eye = V(0, 0, 0); let D = DETAIL.smooth; let w = 0; let h = 0; let off = null; let crowd = null; camera.layers.enableAll()
  return {
    /** небо меняется: перед следующим кадром переписать картинку под мазками */
    heaven () { stale = 'fast' },
    /** камера смотрит вверх, мазков там нужно больше */
    nebo (on) { vault.high(on); stale = 'fast' },
    land, look, here, crowns, bodies, sh, shine, strips, zoo, sails, figures: pk.head.figures, later: pk.head.later,
    detail (mode) { D = DETAIL[mode]; U.uFine.value = D.fine; for (const q of [...grass, ...waves, ...fences, vault]) q.detail(mode); if (w) this.size(w, h) },
    size (w_, h_) { w = w_; h = h_; if (!rt || rt.width !== w || rt.height !== h) { if (rt) { rt.depthTexture.dispose(); rt.dispose(); half.dispose() } rt = target(w, h); half = target(w, h, 0, false); post.u.uBlk.value = half.texture; post.u.uRes.value.set(w, h) } const s = Math.max(h / 1000 * D.oil, D.fine ? 0.55 : 0.75); step.value.set(s / w, s / h); shine.setSize(Math.round(w * D.glass), Math.round(h * D.glass)) },
    // настоящие люди: рисуются вместе со сценой, места и шаг считаются каждый кадр
    join (f) { crowd = f; f.tale = zoo?.chase; scene.add(...part('люди', f.meshes)) },
    pick () { VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(VP); eye.copy(camera.position); for (const b of bodies) b.pick(eye, D.near); for (const p of picks) p.pick(eye, frustum, D.near); for (const f of fences) f.pick(eye, frustum); for (const g of grass) g.pick(eye, frustum, lush); for (const g of roofs) g.pick(eye, D.straw[0] * lush, D.straw[1]); for (const c of crowns) { const k = c.dense?.() ?? 1; if (k > 0) c.pick(eye, frustum, D.leaf[0] * lush * k, D.leaf[1]); else for (const b of c.draws) b.m.visible = false } lake.visible = !this.frozen && lakeOnScreen(); for (const q of waves) { if (lake.visible) q.pick(eye, frustum, lush); else q.m.visible = false } if (this.empty) { for (const m of [...crowd?.meshes || [], ...zoo?.meshes || [], ...zoo?.mirrors || []]) m.visible = false } if (crowd && !this.empty) { crowd.update(U.uTime.value, eye, frustum); crowd.pick() } if (zoo && !this.empty) { zoo.near = D.near; zoo.update(U.uTime.value, eye, frustum, crowd, lake.visible); zoo.pick() } for (const s of sails) s.turn(U.uTime.value); flakes.step() },
    draw () { this.shoot(); if (off !== 'обработка') this.oil(rt) },
    /** сцена без обработки. x0 и x1: какую часть ширины рисовать, от 0 до 1, остальное закроет другой год */
    shoot (x0 = 0, x1 = 1) {
      const some = x0 > 0 || x1 < 1; const l = Math.floor(x0 * w); const n = Math.ceil(x1 * w) - l; if (some) { camera.setViewOffset(w, h, l, 0, n, h); rt.viewport.set(l, 0, n, h); rt.scissor.set(l, 0, n, h); rt.scissorTest = true }
      this.pick(); if (stale) { const fast = stale === 'fast'; dome(fast); stale = fast ? 'full' : '' }
      if (lake.visible && off !== 'пруд') { flipped.projectionMatrix.copy(camera.projectionMatrix); flipped.projectionMatrixInverse.copy(camera.projectionMatrixInverse); flipped.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, turnOver); flipped.matrixWorld.copy(flipped.matrixWorldInverse).invert(); U.uEye.value.set(eye.x, 2 * land.water - eye.y, eye.z); crop(); renderer.setRenderTarget(shine); renderer.clear(); renderer.render(glass, flipped); U.uEye.value.copy(eye) }
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); if (some) { camera.clearViewOffset(); rt.viewport.set(0, 0, w, h); rt.scissor.set(0, 0, w, h); rt.scissorTest = false } return rt
    },
    /** краска поверх снятого кадра */
    oil (src) {
      lens.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); block.u.uImg.value = post.u.uImg.value = src.texture; lens.uDep.value = src.depthTexture
      if (PAGE.uFocus.value.z > 0.01) { const a = Math.ceil(w / 3); const b = Math.ceil(h / 3); if (!small || small.width !== a || small.height !== b) { small?.dispose(); small = target(a, b, 0, false) } less.u.uImg.value = src.texture; less.u.uStep.value.set(0.75 / w, 0.75 / h); less.run(renderer, small); lens.uLow.value = small.texture } else if (small) { small.dispose(); small = lens.uLow.value = null }
      block.run(renderer, half); glow.run(renderer, src, camera); post.run(renderer)
    },
    // первый кадр со всеми предметами сразу, пока висит заставка: иначе каждый новый дом или дерево, попав в кадр, на миг задерживает картинку
    // pause: то же самое, но частями, между кадрами неба
    async warm (pause = null) {
      this.pick(); const all = []; for (const s of [scene, glass]) s.traverse(o => { if (o.isMesh) all.push([o, o.visible, o.frustumCulled]) }); const size = pause ? 45 : all.length
      // программы собираются в стороне, картинки приходят по одной за кадр
      if (pause) { await programs(renderer, all.map(q => q[0]), scene, camera); const seen = new Set(); for (const [o] of all) for (const u of Object.values(o.material.uniforms || {})) for (const t of [u?.value].flat()) if (t?.isTexture && t.image && !t.isDepthTexture && !t.isRenderTargetTexture && !seen.has(t)) { seen.add(t); renderer.initTexture(t); if (t.image.width * t.image.height > 1e6) await pause() } }
      for (let k = 0; k < all.length; k += size) {
        all.forEach(([o], i) => { o.visible = i >= k && i < k + size; o.frustumCulled = false }); shine.scissor.set(0, 0, 1, 1); shine.scissorTest = true; renderer.setRenderTarget(shine); renderer.render(glass, camera); rt.scissor.set(0, 0, 1, 1); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(scene, camera); rt.scissorTest = false; rt.scissor.set(0, 0, w, h); renderer.setRenderTarget(null); if (pause) await pause()
      }
      for (const [o, v, c] of all) { o.visible = v; o.frustumCulled = c }
    },
    /** деревня больше не нужна: отдать видеокарте всё, что занимала только она. Общие кисти, холст и список граней мазка остаются */
    gone () {
      const own = new Set(); for (const s of [scene, glass, shade]) { s.traverse(o => { if (!o.isMesh) return; const g = o.geometry; if (g.index === links()) g.index = null; if (g !== TRI) g.dispose(); for (const [k, u] of Object.entries(o.material.uniforms || {})) if (u !== U[k]) for (const t of [u?.value].flat()) if (t?.isTexture) own.add(t); o.material.dispose() }); s.clear() }
      own.delete(shine.texture); for (const t of own) t.dispose(); if (west) west.gone = true; for (const q of [sh, west?.map, rt, half, shine, small]) { q?.depthTexture?.dispose(); q?.dispose() } for (const p of [less, block, post, glow.bright, glow.blur, glow.rays]) p.m.dispose(); glow.drop(); noiseT.dispose()
    },
    // спрятать одну часть картинки на время замера; без имени всё возвращается
    without (name = null) { off = name; camera.layers.enableAll(); if (PART[name]) camera.layers.disable(PART[name]) },
    /** поставить другое тело: «церковь/роспись», «школа/изба»; «школа/» убрать все школы */
    show,
    /** вытоптать землю на глазах: spots как в land.soil, [] вернуть как было */
    wear,
    /** прорезать одно окно насквозь, чтобы через него было видно комнату (listy.js): середина стекла, куда внутрь, полширины и полвысоты, метры браузера. Возвращает, как вставить обратно */
    window (at, inside, w, h, deep = 0.02) {
      let best = null; let d = 1e9; for (const q of homes) { const { mid, r: R } = q.body; const k = mid.distanceTo(at) - R; if (k < d) { d = k; best = q.mesh } } const m = this.holed().material; m.uniforms.uHole.value.set(at.x, at.y, at.z, deep); m.uniforms.uHoleN.value.set(inside.x, inside.z, w, h); best.material = m; return () => { best.material = solid }
    },
    /** та же краска с прорезью: отдельная программа для видеокарты, поэтому её готовят заранее */
    holed () { return this.cut ??= new T.Mesh(homes[0].mesh.geometry, mat(SOLID_V, SOLID_F, { defines: { HOLE: 1 }, uniforms: { uHole: { value: new T.Vector4() }, uHoleN: { value: new T.Vector4() } } })) },
    /** empty: true, и ни людей, ни скотины: пока перед нами проходят зима и весна (pora.js) */
    empty: false,
    /** 1886 год, для pora.js: краски земли и травы, деревья, что лежит на земле */
    paint: { G, grass: grass.u, groves, bare },
    /** всё, что бросает тень, и как с этим покончить: проезд 1837 года (proezd.js) считает тени сам, солнце у него ходит по небу */
    casters: look.proezd ? { shade, spent, crowns, paint: PARAD } : null,
    /** посчитать тень солнца заново: skip говорит, чьей тени в ней больше нет, wide: насколько дальше на восток её считать. Возвращает новую, прежнюю держит тот, кто звал */
    async bake (skip, pause, wide = 0) { const off = new Set(shade.children.filter(skip)); for (const o of off) shade.remove(o); const box = BOUNDS.clone(); box.max.x += wide; const out = await shadowMap(renderer, shade, box, 4096, pause); for (const o of off) shade.add(o); return out },
    /** тень от другого солнца, для живой страницы (stranica.js): считаем, пока зритель думает над ответом, а надеваем в небе. Прежнюю держим: зритель может вернуться к выбору */
    async west (dir, pause) {
      if (!look.west || west) return; west = { sun: sunDir(...dir), on: false }; const old = [U.uSh.value, U.uShM.value.clone(), U.uShR.value.clone()]; const map = await shadowMap(renderer, shade, BOUNDS, 4096, pause, west.sun); if (!look.seasons) spent()
      if (west.gone) { map.depthTexture.dispose(); map.dispose(); return } Object.assign(west, { map, set: [U.uSh.value, U.uShM.value.clone(), U.uShR.value.clone()] }); U.uSh.value = old[0]; U.uShM.value.copy(old[1]); U.uShR.value.copy(old[2])
    },
    /** надеть её или вернуть дневную: одним кадром, пока деревни не видно или солнца почти нет */
    turnWest (on = true) {
      if (!west?.set || west.on === on) return; if (on) west.day = [U.uSh.value, U.uShM.value.clone(), U.uShR.value.clone(), U.uSun.value.clone()]; west.on = on; const [t, m, r, sun = west.sun] = on ? west.set : west.day; U.uSh.value = t; U.uShM.value.copy(m); U.uShR.value.copy(r); U.uSun.value.copy(sun)
    },
    /** дворы, которых в начале года ещё нет: их приносит ответ (1886-sklon.bin). Пока двор не показали, его не видно. panes: где у него окна, lamp: горят ли они */
    async bring (more, pause) {
      const yards = new Map(); const near = (x, y) => yards.get(more.head.boxes.reduce((a, b) => Math.hypot(b[1] - x, b[2] - y) < Math.hypot(a[1] - x, a[2] - y) ? b : a).at(-1)); const { fence: wattle, smoke: puffs, trees, objects } = more.head
      for (const o of objects) {
        const id = o.id.split('/')[1]; const lamp = { value: 0 }; const from = shade.children.length; fronton(more, o); const g = geometry(more, o.id + '.', { aC: o.id + '.c', aU: o.id + '.u' }); g.boundingSphere = new T.Sphere(V(0, 0, 0), 1.74); const all = stand(g, o, true, mat(SOLID_V, SOLID_F, { uniforms: { uLamp: lamp } })); if (o.straw) { const r = roof(more, o.id, o); roofs.push(r); add(...part('дома', [r.m])); all.push(r.m) }
        yards.set(id, { id, at: V(...o.solid.mid.map((c, i) => c + o.at[i])), lamp, all, dark: shade.children.slice(from), panes: panes(more, o), trees: [], smoke: null }); await pause()
      }
      for (const y of yards.values()) {
        const mine = wattle.filter(q => near(q[0], q[1]) === y); if (mine.length) { const f = y.wattle = new Wattle(mine); f.detail(D.fine ? 'beauty' : 'smooth'); fences.push(f); add(...f.draws.map(b => b.m)); const m = f.all(); shade.add(m); y.dark.push(m) }
        const from = puffs.filter(q => q[3] === y.id); if (from.length) { y.smoke = smoke(from); y.smoke.material.uniforms.uPuff.value = 0; add(y.smoke) }
        for (const [name, list] of Object.entries(trees)) { const own = list.filter(t => near(t[0], t[1]) === y); if (own.length) { const q = plant(name, own); y.trees.push(q); y.dark.push(...Object.values(q.dark).flat()) } }
        y.show = on => { y.on = on; for (const q of y.all) q.visible = on; if (y.wattle) y.wattle.off = !on; if (y.smoke) y.smoke.visible = on; for (const t of y.trees) t.live.fill(on ? 1 : 0) }; y.show(false); await pause()
      }
      return yards
    },
    /** у каждого дома свой огонь: где у него окна и lamp, горят ли они. out: стёкла снова слушаются общего вечера (ogni.js) */
    scene, glass, lamps () {
      const mine = new Set(here.map(r => r.id)); return pk.head.objects.filter(o => o.solid && (mine.has(o.id) || o.id.startsWith('общее'))).flatMap(o => {
        const list = panes(pk, o); const home = homes.find(h => h.id === o.id); if (!list.length || !home) return []; const lamp = { value: 0 }; const { mesh } = home; const was = mesh.material; const m = mesh.material = mat(SOLID_V, SOLID_F, { uniforms: { uLamp: lamp } }); return [{ id: o.id, at: home.body.mid, panes: list, lamp, out () { mesh.material = was; m.dispose() } }]
      })
    },
    get wet () { return lake.visible },
    // реже мазки, если ноутбук не успевает
    thin (k) { lush = k }
  }
}

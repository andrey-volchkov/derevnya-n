// Краска 1837 года, которой нет у других лет (years.js, proezd): дорога подметена и на ней остаются следы, капли прибивают пыль, встают лужи, а побелка стекает со стен. Чем управляет proezd.js.
// Куски вставлены в краску земли и построек (village.js) и собираются только с define PARAD, поэтому остальные годы рисуются прежними программами.
import { T } from './core.js'

// uParad: видны ли следы метлы; насколько мокро; сколько побелки смыто; сколько упало первых капель. uLiven: сила дождя, сколько белого в лужах. uSled: карета проехала: насколько сбоку от середины дороги, до какой точки на север от неё уже след (метры карты), виден ли след
export const PARAD = { uParad: { value: new T.Vector4(1, 0, 0, 0) }, uLiven: { value: new T.Vector2() }, uSled: { value: new T.Vector3() } }
/** середина большой дороги у деревни, от y -62 до 95: x на высоте y. Та же строка ниже, в way: вбок от середины и вдоль, метры */
export const roadX = y => 112.508 + 0.307885 * y - 9.789e-5 * y * y

const HEAD = 'uniform vec4 uParad; uniform vec2 uLiven; uniform vec3 uSled;\n'
export const SOIL_HEAD = HEAD + /* glsl */`
vec2 way(vec2 w) { float y = -w.y; return vec2((w.x - 112.508 - .307885 * y + 9.789e-5 * y * y) * .9557, y * 1.0463); }
vec2 sunny2() { return normalize(vec2(dot(uSun.xz, vec2(.956, .294)), dot(uSun.xz, vec2(.294, -.956)))); }
// на дороге ли точка: p её место вдоль дороги, a краска земли
float onRoad(vec2 p, vec3 a) { return smoothstep(-.02, .10, (a.r - a.g) / max(a.r, .02)) * smoothstep(5.8, 4.7, abs(p.x) + (vn(p * .9) - .5) * 1.6) * step(-66., p.y) * step(p.y, 100.); }
// взмахи метлы: внахлёст, как чешуя, верхний закрывает нижние. Отдаёт место от середины взмаха и его размах
vec3 vzmah(vec2 p) { float r0 = floor((p.y + 1.5) / .86); for (int i = 0; i < 5; i++) { float r = r0 - float(i), t = h21(vec2(r, 7.)); vec2 c = vec2((floor(p.x / 1.9 - t) + .5 + t) * 1.9, r * .86); c += (vec2(h21(c + 3.), h21(c + 9.)) - .5) * vec2(.6, .4); float R = 1.34 + .26 * h21(c); if (distance(p, c) < R) return vec3(p - c, R); } return vec3(0., 1., 1.5); }
// насколько здесь светлее от борозд метлы при таком солнце S: по кромке взмаха валик пыли
float metla(vec3 v, vec2 S) { float d = length(v.xy), k = d / v.z; vec2 e = v.xy / max(d, .01); return (sin(d * 24. + 1.7 * vn(v.xy * 3.)) * .30 + (vn(vec2(atan(e.x, e.y) * 1.6, d * 9.)) - .5) * .9) * smoothstep(.12, .40, k) * (1. - smoothstep(.84, .93, k)) + (dot(e, S) * 1.35 + .25) * smoothstep(.86, .94, k) - .55 * smoothstep(.70, .86, k) * smoothstep(.93, .86, k); }
// след кареты. x: колея, y: валик пыли по её краям, z: копыта
vec3 sled(vec2 p) { if (uSled.z < .01 || p.y < uSled.y * 1.0463 || abs(p.x - uSled.x) > 1.6) return vec3(0.); float x = p.x - uSled.x + (vn(vec2(p.y * .35, 3.)) - .5) * .16, w = abs(abs(x) - .84), i = floor(p.y / 1.15), rut = smoothstep(.085, .040, w); vec2 h = vec2(abs(x) - .56, (fract(p.y / 1.15) - .5) * 1.15) + (vec2(vn(vec2(i, 4. + step(0., x))), vn(vec2(i, 8. + step(0., x)))) - .5) * vec2(.36, .8); return vec3(rut, smoothstep(.20, .11, w) * (1. - rut), smoothstep(.13, .07, length(h * vec2(1.1, .85)))) * uSled.z; }
vec3 mokro(vec3 a, float k) { vec3 b = mix(vec3(dot(a, vec3(.33))), a, .72); return mix(a, b * b * 1.1 + b * .36, k * .9); }
// лужи: во вмятинах и в колеях
float luzha(vec2 w, vec2 p, float on, float bare) { float wet = uParad.y; if (wet < .25) return 0.; float low = vn(w * .42 + 3.) * .50 + vn(w * 1.35) * .27 + vn(w * 3.7) * .11 - .13 * smoothstep(.45, .08, abs(abs(p.x - uSled.x) - .84)) * on; return bare * smoothstep(.185 + .165 * wet, .125 + .165 * wet, low) * smoothstep(.25, .8, wet); }
`
// до света: a краска земли, d сколько метров до глаз. После: c готовая краска, n наклон
export const SOIL_A = /* glsl */`
  vec2 pw = way(vP.xz), ph = vP.xz; float bare = smoothstep(-.02, .10, (a.r - a.g) / max(a.r, .02)), on = onRoad(pw, a), close = 1. - smoothstep(22., 60., d); vec3 tr = sled(pw) * (1. - smoothstep(40., 80., d));
  if (on * close * uParad.x > .01) a *= 1. + metla(vzmah(pw), sunny2()) * .40 * (1. - .75 * smoothstep(.15, .75, uSun.y)) * on * close * uParad.x * (1. - .8 * uSled.z * step(uSled.y * 1.0463, pw.y) * smoothstep(1.6, .7, abs(pw.x - uSled.x)));
  a *= 1. - .46 * tr.x + .26 * tr.y - .42 * tr.z;
  // первые капли в пыли: тёмные кружки
  if (uParad.w > .001 && uParad.y < .9) { float s = 0.; if (d < 16.) for (int i = 0; i < 3; i++) { float g = i == 0 ? .105 : i == 1 ? .143 : .19; vec2 q = ph / g + float(i) * 5.3, c = floor(q); vec2 j = vec2(h21(c + 2.), h21(c + 5.)) * .5 + .25; float h = h21(c + 11.), r = (.10 + .16 * h21(c + 17.)); s = max(s, step(h, uParad.w * .75) * smoothstep(r, r * .72, length(fract(q) - j))); } a *= 1. - .52 * (1. - uParad.y) * mix(s, uParad.w * .5, smoothstep(9., 16., d)); }
  float pool = luzha(ph, pw, on, bare); a = mokro(a, uParad.y); n = normalize(mix(n, vec3(0., 1., 0.), pool));`
export const SOIL_B = /* glsl */`
  if (pool > .01) {
    vec3 E = normalize(uEye - vP); vec2 rip = vec2(0.); if (uLiven.x > .01 && d < 40.) for (int i = 0; i < 3; i++) { vec2 q = ph * (i == 0 ? 3.1 : i == 1 ? 4.3 : 6.1) + float(i) * 7.7, c = floor(q), f = fract(q) - .5 - (vec2(h21(c + 1.), h21(c + 6.)) - .5) * .5; float t = fract(uTime * 1.7 + h21(c + 3.)), l = length(f); if (h21(c + 21. + floor(uTime * 1.7 + h21(c + 3.))) < uLiven.x) rip += f / max(l, .01) * sin(clamp((l - t * .42) * 60., -3.14, 3.14)) * (1. - t); }
    vec3 m = reflect(-E, normalize(vec3(rip.x * .16 + (k.r - .5) * .03, 1., rip.y * .16 + (k.b - .5) * .03))); float white = smoothstep(.44, .66, vn(ph * vec2(1.1, 1.7) + vec2(vn(ph * 2.3) * 1.4)) * .7 + vn(ph * 5.) * .3) * uLiven.y; vec3 mud = paint(mix(vec3(.085, .072, .060), vec3(.70, .685, .64), white * .85), vec3(0., 1., 0.), vis, .9, vec2(.5), vP);
    c = mix(c, mix(mud, dome(vec3(m.x, abs(m.y), m.z)), (1. - .55 * white) * (.30 + .60 * pow(1. - sat(E.y), 3.)) * exp(-d * .004)), pool); }`
// мазки земли (strokes.js): на дороге они ложатся по взмахам метлы и вдоль колеи, а из луж уходят
export const DAB_SOIL = /* glsl */`
  { float bare = smoothstep(-.02, .10, (c.r - c.g) / max(c.r, .02)); vec2 pw = way(w); float on = onRoad(pw, c); vec3 tr = sled(pw);
    if (S < 1.6 && on > .3 && uParad.x > .01) { vec3 v = vzmah(pw); float dd = max(length(v.xy), .01), gone = uSled.z * step(uSled.y * 1.0463, pw.y) * smoothstep(1.6, .7, abs(pw.x - uSled.x)); vec2 t = vec2(v.y, -v.x) / dd + .16 * (p.xy - .5); t = normalize(mix(t, vec2(.12 * (p.x - .5), 1.), gone)); X = vec3(.956 * t.x + .294 * t.y, 0., .294 * t.x - .956 * t.y); X.y = -(N.x * X.x + N.z * X.z) / N.y; float low = 1. - .75 * smoothstep(.15, .75, uSun.y); c = tune(m) * (.94 + .12 * q.y) * (1. + metla(v, sunny2()) * .52 * low * on * uParad.x * (1. - .8 * gone)); wid *= .62; len *= mix(1., 1.25, step(S, .5)); }
    c *= 1. - .50 * tr.x + .28 * tr.y - .30 * tr.z; if (tr.x + tr.y > .4) { X = normalize(vec3(.294, 0., -.956)); wid = min(wid, .030); }
    float pool = luzha(w, pw, on, bare); if (pool > .35 || (S < .9 && q.x < uParad.w * .85 * smoothstep(20., 9., d))) { none(); return; } c = mokro(c, uParad.y); }`

// постройки. lime: белёная стена. Белое сходит сверху вниз дорожками, под ним серые доски и брёвна; под застрехой и в щелях чуть остаётся. Церковь и усадьбу дождь не берёт: там белый камень и масляная краска
export const WALL_HEAD = HEAD + /* glsl */`
// дорожки, которыми вода смывает мел: x смыто ли здесь, y белое, что набежало к нижнему концу дорожки. go: сколько побелки уже смыло. Сверху дорожка проступает исподволь, внизу кончается круглой каплей
vec2 potek(vec2 q, float go) { float keep = 1., milk = 0.; for (int i = 0; i < 4; i++) { float f = float(i), w = i == 0 ? .23 : i == 1 ? .13 : i == 2 ? .080 : .047, x = (q.x + (vn(vec2(q.x * 1.7 + f * 9., q.y * 2.2)) - .5) * (.03 + w * .5)) / w + f * 7.31, c = floor(x), h = h21(vec2(c, f + 3.)), h2 = h21(vec2(c, f + 9.)), tall = 2.2 + 1.3 * h, y = q.y / tall + h * 5., e = floor(y), down = (1. - fract(y)) * tall, len = (go * 1.8 - .95 * h21(vec2(c + 31., e + f * 5.))) * 3.2, d = len - down;
  if (d > 0.) { float wide = (.20 + .24 * h2) * mix(1., .66 + .34 * smoothstep(.5, 1.6, d), smoothstep(0., w * 3., d)), r = max(wide * w, .001), tip = sqrt(max(1. - pow(max(1. - d / (r * 1.6), 0.), 2.), 0.)); float k = smoothstep(wide * tip + .02, wide * tip * .45, abs(fract(x) - .5)) * smoothstep(0., .75, down) * smoothstep(0., .45, tall - down) * (.62 + .38 * h2); keep *= 1. - k; milk = max(milk, k * smoothstep(w * 2.2, 0., d)); } } return vec2(1. - keep, milk); }
`
export const WALL = /* glsl */`
  float lime = m == 5 || abs(n.y) > .6 || -vP.z > 92. && vP.x < 70. ? 0. : smoothstep(.52, .64, min(vC.r, min(vC.g, vC.b)));
  if (lime > .01 && uParad.z > .001) { float go = uParad.z; vec2 s = potek(q, go); float all = smoothstep(.46, 1.02, go + (vn(vec2(q.x * 6., q.y * 1.1)) - .5) * .50 + (k.g - .5) * .16), rest = near * smoothstep(.70, .84, k.b) * .5, gone = max(s.x, all) * (1. - rest);
    vec3 wood = mix(vec3(.225, .200, .175), vec3(.150, .130, .112), k.r) * (1. - near * .30 * smoothstep(.62, .88, vn(vec2(q.x * 1.6, q.y * 41.)))); a = mix(a, a * vec3(.80, .81, .83), go * lime * (1. - gone)); a = mix(a, wood, gone * lime * .95); a = mix(a, vec3(.86, .85, .81), s.y * (1. - all) * lime * .75); }
  float damp = uParad.y * (1. - lime * .6); a *= 1. - .34 * damp; if (uParad.w > .001 && uParad.y < .9 && near > .01) { vec2 g = q / .062, c = floor(g); a *= 1. - .46 * (1. - uParad.y) * step(h21(c + 11.), uParad.w * (n.y > .7 ? .7 : .34)) * smoothstep(.34, .22, length(fract(g) - vec2(h21(c + 2.), h21(c + 5.)) * .4 - .3)); }`

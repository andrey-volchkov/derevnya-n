// Ожившая живопись: всё сложено из крупных мазков, которые держатся на самих предметах и не ползут при движении камеры.
import { T, U, V, Dabs, ball, tiles, HEAD, Pass, QUAD, SOLID, PLANT, blob, buildings, chimneys, clamp, data, fbm, folk, full, garden, image, inst, lin, many, mat, near, noise, pixels, rng, shadowMap, smooth, still, straws, sunDir, target, tex, trees } from './core.js'

const LIGHT = /* glsl */`
uniform sampler2D uBrush, uDaub;
// тень облака: передний план и дальние куски поляны в прохладной тени, изба и холм на солнце
float cloud(vec2 p) { float n = fbm(p * .022 + 3.7); float front = smoothstep(9.2, 12.2, dot(p, vec2(.42, .90)) + 4.5 * (vn(p * .13) - .5)); return mix(1., .10, sat(max(front, smoothstep(.54, .62, n) * smoothstep(24., 60., length(p - vec2(2., -4.))) * smoothstep(20., 40., length(p - vec2(-24., -101.)))))); }
vec3 haze(vec3 c, vec3 P) { vec3 v = P - uEye; float d = length(v), h = (1. - exp(-max(d - 60., 0.) / 520.)) * .92; float s = pow(sat(dot(normalize(v.xz), normalize(uSun.xz)) * .5 + .5), 2.); return mix(c, mix(vec3(.46, .52, .70), vec3(1.10, .76, .44), s), h); }
vec3 curve(vec3 c) { return 1.06 * (1. - exp(-c * 1.18)); }
vec3 paint(vec3 alb, vec3 n, float vis, float ao, vec2 j, vec3 P) {
  float nl = sat(dot(n, uSun)); vec3 E = vec3(4.05, 2.50, 1.06) * (nl * vis) + mix(vec3(.34, .24, .17), vec3(.38, .46, .90), n.y * .5 + .5) * ao; vec3 c = alb * E * (.80 + .40 * j.x); c *= mix(vec3(1.15, .97, .80), vec3(.86, .99, 1.22), j.y); return toS(curve(haze(c, P))); }
`
const seen = (g, m, M, order) => { const o = still(g, m, M, order); o.frustumCulled = true; return o }
const lay = { side: T.DoubleSide, alphaToCoverage: true }
// мазок: лежит вдоль направления D, шириной поперёк, один цвет на весь мазок
const DAB_V = LIGHT + /* glsl */`
in vec3 position; out vec2 vUv; flat out vec3 vC; out float vT;
void put(vec3 A, vec3 X, vec3 N, float len, float wid, float face, float lift, float rnd, vec3 S) {
  vec3 E = uEye - A; float d = length(E); E /= d; wid = max(wid, uPx * d * 1.35); vec3 Y = normalize(cross(N, X)), Yv = normalize(cross(E, X)); Y = normalize(mix(Y, Yv * (dot(Y, Yv) < 0. ? -1. : 1.), face)); vec3 P = A + X * (position.x * len) + Y * (position.y * wid) + E * lift + S;
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); float k = floor(fract(rnd * 91.7) * 16.); vec2 uv = position.xy * .5 + .5; if (fract(rnd * 37.3) > .5) uv.y = 1. - uv.y; vUv = (vec2(mod(k, 4.), floor(k / 4.)) + mix(vec2(.012), vec2(.988), uv)) * .25; vT = position.x * .5 + .5; }
`
const DAB_F = LIGHT + /* glsl */`in vec2 vUv; flat in vec3 vC; in float vT; out vec4 o; uniform float uRoot;
void main() { vec4 b = texture(uBrush, vUv); if (b.r < .22) discard; o = vec4(vC * (.90 + .20 * b.g) * mix(1. - uRoot, 1. + uRoot * .35, vT), smoothstep(.22, .62, b.r)); }`

const GROUND_V = 'in vec3 position, normal; out vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
const MAPS = /* glsl */`uniform sampler2D uGn, uGm, uGf;
vec3 land(vec3 P, float bias) { vec2 b = vec2(P.x, -P.z) - vec2(2., 8.); float e = max(abs(b.x), abs(b.y)); vec3 c = texture(uGf, b / 6656. + .5, bias).rgb; c = mix(c, texture(uGm, b / 832. + .5, bias).rgb, 1. - smoothstep(392., 414., e)); return toLin(mix(c, texture(uGn, b / 128. + .5, bias + 1.).rgb, 1. - smoothstep(57., 63., e))); }
vec3 tune(vec3 c) { float g = dot(c, vec3(.3, .6, .1)); c = max(mix(vec3(g), c, 1.32), 0.); float gr = sat((c.g - c.r) / max(c.g, .001) * 5. + .55); return c * mix(vec3(1.36, 1.10, 1.14), vec3(1.02, 1.04, .92), gr); }
// ковёр мазков на земле: с расстоянием мазок крупнее, чтобы на холсте он оставался одинаковым
vec3 daub(vec2 p, float d) { float l = max(log2(d / 34.), 0.), f = floor(l), t = smoothstep(.35, .65, l - f), s = 8. * exp2(f); mat2 R = mat2(.97, -.24, .24, .97); return mix(texture(uDaub, R * p / s).rgb, texture(uDaub, R * p / (s * 2.) + .37).rgb, t); }`
const GROUND_F = LIGHT + MAPS + /* glsl */`in vec3 vP, vN; out vec4 o;
void main() { float d = distance(vP, uEye); vec3 k = daub(vP.xz, d), a = tune(land(vP + vec3(k.r - .5, 0., k.b - .5) * min(d * .05, 9.), 1.5)); float vis = sunSoft(vP + vec3(0., .12, 0.), .10) * cloud(vP.xz); o = vec4(paint(a, normalize(vN + vec3(0., .4, 0.)), vis, .95, k.rb, vP), 1.); }`
const CROP_V = 'in vec3 position, normal; in vec2 aK; out vec3 vP, vN; out vec2 vK; void main() { vP = position; vN = normal; vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
const CROP_F = LIGHT + MAPS + /* glsl */`in vec3 vP, vN; in vec2 vK; out vec4 o;
void main() { vec3 k = daub(vP.xz + vP.y * 1.7, distance(vP, uEye)); vec3 a = vK.x < 1.5 ? vec3(.78, .43, .075) : vK.x < 2.5 ? vec3(.62, .55, .21) : vec3(.11, .22, .06); a *= mix(.42, 1., smoothstep(.15, .9, vK.y)); float vis = sunSoft(vP + vec3(0., .3, 0.), .16) * cloud(vP.xz); o = vec4(paint(a, normalize(vN * vec3(.6, 1., .6) + vec3(0., .3, 0.)), vis, .9, k.rb, vP), 1.); }`
// постройки: цвет крупными мазками вдоль стены
const SOLID_V = 'in vec3 position; in vec4 aN, aC0, aC1, aK; in mat4 instanceMatrix; out vec3 vP, vN, vC, vO; out float vA; void main() { mat4 M = modelMatrix * instanceMatrix; vec4 w = M * vec4(position, 1.); vP = w.xyz; vO = position + M[3].xyz * .37; vN = mat3(M) * aN.xyz; int a = int(aK.x + .5), b = int(aK.y + .5); vC = aC1.a > .001 ? AV[b] * toLin(aC1.rgb) : AV[a] * toLin(aC0.rgb); vA = aC0.a; gl_Position = projectionMatrix * viewMatrix * w; }'
const SOLID_F = LIGHT + /* glsl */`in vec3 vP, vN, vC, vO; in float vA; out vec4 o;
void main() { vec3 n = normalize(vN), V = uEye - vP; if (dot(n, V) < 0.) n = -n; vec2 q = abs(n.y) > .75 ? vO.xz : vec2(abs(n.x) > abs(n.z) ? vO.z : vO.x, vO.y); vec3 k = texture(uDaub, q / 4.2).rgb; float g = dot(vC, vec3(.33)); vec3 a = mix(vec3(g), vC, 1.18) * vec3(1.16, 1.06, 1.) + vec3(.012, .009, .016);
  float vis = sunSoft(vP + n * .09, .04) * cloud(vP.xz); o = vec4(paint(a, n, vis, mix(.45, 1., vA), mix(vec2(.5), k.rb, .85), vP), 1.); }`
const PLANT_V = 'in vec3 position; in vec4 aN, aC; in mat4 instanceMatrix; out vec3 vP, vN, vC, vO; out float vA; void main() { mat4 M = modelMatrix * instanceMatrix; vec4 w = M * vec4(position, 1.); vP = w.xyz; vO = vP; vN = mat3(M) * aN.xyz; vC = toLin(aC.rgb) * 1.25; vA = 1.; gl_Position = projectionMatrix * viewMatrix * w; }'
const FOLK_V = PLANT_V.replace('in mat4 instanceMatrix;', '').replace('modelMatrix * instanceMatrix', 'modelMatrix')
const BLOB_V = 'in vec3 position, normal; out vec3 vP, vN; void main() { vec4 w = modelMatrix * vec4(position * .93, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }'
const BLOB_F = LIGHT + 'in vec3 vP, vN; uniform vec3 uTone; out vec4 o; void main() { vec3 n = normalize(vN); vec3 k = texture(uDaub, vec2(vP.x + vP.z, vP.y) / 6.).rgb; o = vec4(paint(uTone, n, sunAt(vP + n * .5) * .55 * cloud(vP.xz), .62, k.rb, vP), 1.); }'

// небо: сначала гладкое, поверх него широкие мазки того же неба
const SKY = /* glsl */`
float puff(vec2 p) { float n = fbm(p); return n; }
vec3 heaven(vec3 d) {
  float el = d.y, az = atan(d.x, -d.z); float s = sat(dot(normalize(d.xz), normalize(uSun.xz)) * .5 + .5); vec3 low = mix(vec3(.86, .72, .66), vec3(1.45, .90, .38), pow(s, 1.5)), mid = mix(vec3(.30, .56, .72), vec3(.78, .82, .62), pow(s, 2.2)), top = vec3(.09, .29, .54);
  vec3 c = mix(low, mid, smoothstep(.0, .13, el)); c = mix(c, top, smoothstep(.09, .60, el)); c += vec3(1., .62, .24) * pow(sat(dot(d, uSun)), 9.) * .55;
  // кучевые облака у горизонта, свет слева и сверху
  vec2 p = vec2(az * 3.1 + 1.7, el * 8.5); float big = puff(p * vec2(1., 1.) + 4.2), den = big + .16 * (puff(p * 3.1) - .5) - .565 + .16 * smoothstep(.02, .09, el) - .34 * smoothstep(.17, .34, el); float m = smoothstep(.0, .055, den);
  vec2 q = p + vec2(-.16, .20); float lit = sat(.5 + 3.4 * (big + .16 * (puff(p * 3.1) - .5) - puff(q + 4.2) - .16 * (puff(q * 3.1) - .5))); vec3 cl = mix(vec3(.36, .37, .60), mix(vec3(1.25, .98, .82), vec3(1.55, 1.10, .62), s), smoothstep(.20, .80, lit)); c = mix(c, mix(cl, low, smoothstep(.09, .0, el) * .75), m * .94);
  // высокие перистые
  vec2 h = d.xz / (el + .10); float w = smoothstep(.50, .80, fbm(vec2(h.x * .55 + h.y * .2, h.y * 1.5))) * smoothstep(.16, .40, el); return mix(c, vec3(.98, .86, .76), w * .55); }
`
const SKY_V = LIGHT + SKY + /* glsl */`in vec3 position; in vec4 iA; out vec2 vUv; flat out vec3 vC; out float vT;
void main() { float az = iA.x, el = iA.y; vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)), X = vec3(cos(az), 0., sin(az)), Y = cross(X, d); float a = (iA.z - .5) * .7; vec3 r = h13(iA.z * 917.); vec3 u = X * cos(a) + Y * sin(a), v = Y * cos(a) - X * sin(a); vec3 q = d + u * (position.x * iA.w) + v * (position.y * iA.w * .27);
  gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(q, 1.); gl_Position.z = gl_Position.w * .99999; float k = floor(r.x * 16.); vUv = (vec2(mod(k, 4.), floor(k / 4.)) + mix(vec2(.012), vec2(.988), position.xy * .5 + .5)) * .25; vT = .5; vec3 c = heaven(normalize(d)); c *= .95 + .10 * r.y; c *= mix(vec3(1.04, 1., .95), vec3(.95, 1., 1.06), r.z); vC = toS(curve(c)); }`

// обработка картинки в два прохода. Первый: средний цвет и пестрота квадрата 5×5 вокруг каждой точки
const BLOCK = /* glsl */`uniform sampler2D uImg; uniform vec2 uStep;
void main() { vec3 m = vec3(0.), q = vec3(0.); for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec3 c = textureLod(uImg, vUv + vec2(x, y) * uStep, 0.).rgb; m += c; q += c * c; } m /= 25.; q = abs(q / 25. - m * m); o = vec4(m, sat(log2(1. + 1400. * (q.r + q.g + q.b)) / 8.)); }`
const POST = /* glsl */`uniform sampler2D uImg, uBlk, uDep, uNz; uniform vec2 uRes, uStep; uniform mat4 uInv;
vec3 px(vec2 u) { return textureLod(uImg, u, 0.).rgb; }
// второй: из четырёх квадратов вокруг точки берём самый ровный. Внутри мазка гладко, край мазка остаётся
vec3 oil(vec2 u) { vec3 b = vec3(0.); float w = 0.; for (int s = 0; s < 4; s++) { vec4 k = textureLod(uBlk, u + vec2(s % 2 == 0 ? -2. : 2., s < 2 ? -2. : 2.) * uStep, 0.); float x = exp2(k.a * 8.) - 1., f = 1. / (1. + x * x * x); b += k.rgb * f; w += f; } return b / w; }
vec2 nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(uNz, (i + f + .5) / 64., 0.).rg - .5; }
vec2 wave(vec2 q) { return nz(q * 2.2) * 3.6; }
// неровность контура привязана к самим предметам, а не к экрану: при движении камеры край не плывёт
vec2 wobble(vec2 px1) { float z = 1.; for (int i = 0; i < 5; i++) z = min(z, textureLod(uDep, vUv + vec2(i == 1 ? 3. : i == 2 ? -3. : 0., i == 3 ? 3. : i == 4 ? -3. : 0.) * px1, 0.).r); vec4 h = uInv * vec4(vec3(vUv, z) * 2. - 1., 1.); vec3 P = h.xyz / h.w, d = P - uEye; float l = length(d); if (z > .99998) { d /= l; return wave(vec2(atan(d.x, -d.z), asin(d.y)) * 34.); }
  vec2 q = vec2(P.x * .8 - P.z * .6, P.y + (P.z * .8 + P.x * .6) * .6); float k = log2(max(l, .5) / 34.), f = floor(k), s = exp2(-f); return mix(wave(q * s), wave(q * s * .5 + 9.), smoothstep(.2, .8, k - f)); }
void main() { vec2 e = 1. / uRes; float sc = uRes.y / 1200.; vec2 g = gl_FragCoord.xy / sc, u = vUv + wobble(sc * e) * sc * e; vec3 c = oil(u);
  // рельеф краски: свет ложится сбоку на край мазка
  vec3 W = vec3(.3, .59, .11); float a = dot(px(u + vec2(-1.3, 1.3) * sc * e), W), b = dot(px(u + vec2(1.3, -1.3) * sc * e), W); c *= 1. + clamp((b - a) * .55, -.10, .13);
  // холст
  float t = sin(g.x * 1.9 + vn(g * .06) * 5.) * sin(g.y * 1.9 + vn(g * .06 + 9.) * 5.) * .5 + (h21(floor(gl_FragCoord.xy)) - .5) * .5; c *= 1. + .035 * t;
  vec2 v = vUv - .5; c *= 1. - .42 * smoothstep(.30, .85, length(v * vec2(1.05, 1.))); float l = dot(c, W); c = mix(vec3(l), c, 1.14); c = mix(c, c * c * (3. - 2. * c), .32); o = vec4(c, 1.); }`

export default async function ({ renderer, scene, camera, D }) {
  U.uSun.value.copy(sunDir(249, 13)); const [br, da] = await Promise.all([image('brush.png'), image('daub.png')]); const S = { uBrush: { value: tex(br, { wrap: T.ClampToEdgeWrapping, aniso: 4 }) }, uDaub: { value: tex(da) }, uRoot: { value: 0 } }; const land = D.land
  const G = { ...S, uGn: { value: tex(D.maps.gn, { wrap: T.ClampToEdgeWrapping }) }, uGm: { value: tex(D.maps.gm, { wrap: T.ClampToEdgeWrapping }) }, uGf: { value: tex(D.maps.gf, { wrap: T.MirroredRepeatWrapping }) } }
  scene.add(still(land.geo, mat(GROUND_V, GROUND_F, { uniforms: G }), null, 60), still(land.crops(), mat(CROP_V, CROP_F, { uniforms: G }), null, 50)); const solid = mat(SOLID_V, SOLID_F, { uniforms: S })
  for (const b of buildings(D, 1, /^suslon$/)) { const m = many(b.geo, solid, b.Ms); m.name = b.name; scene.add(m) } const plant = mat(PLANT_V, SOLID_F, { uniforms: S }); for (const g of garden(D)) scene.add(many(g.geo, plant, g.Ms)); scene.add(still(folk(D), mat(FOLK_V, SOLID_F, { uniforms: S })))

  // крыши и стог: мазок вместо пучка соломы
  const ROOF_V = DAB_V + /* glsl */`in vec3 iP; in vec4 iQ, iS; uniform vec2 uBig; void main() { vec4 q = normalize(iQ); mat3 M = mat3(modelMatrix); vec3 X = normalize(M * rot(q, vec3(1., 0., 0.))), N = normalize(M * rot(q, vec3(0., 0., 1.))), A = (modelMatrix * vec4(iP, 1.)).xyz; vec3 r = h13(iP.x * 71.3 + iP.z * 19.1 + iS.w * 7.); float vis = sunAt(A + N * .30) * cloud(A.xz);
    vec3 a = mix(vec3(.62, .36, .105), vec3(.40, .235, .09), r.x); a = mix(a, vec3(.80, .55, .22), step(.84, r.y)); a = mix(a, vec3(.34, .29, .24), iS.z * .7 + step(.93, r.z) * .5); vC = paint(a * 1.12, normalize(N + X * .1), vis, .35 + .65 * iS.y, vec2(r.y, r.z), A); put(A + X * .22, X, N, uBig.x * (.8 + .5 * r.z), uBig.y * (.8 + .5 * r.x), .0, .02 + .10 * r.x, r.y, vec3(0.)); }`
  for (const s of straws(D)) { const n = s.pk.head[s.name + '.p'].n; const main = s.r.m === 'izba'; const count = Math.round(n * (main ? .48 : s.r.m === 'stack' ? .85 : near(s.r) ? .46 : .28)); const g = inst({ iP: s.pk.at(s.name + '.p', false, T.InstancedBufferAttribute), iQ: s.pk.at(s.name + '.q', true, T.InstancedBufferAttribute), iS: s.pk.at(s.name + '.s', true, T.InstancedBufferAttribute) }, QUAD, count); ball(g, s.pk.arr(s.name + '.p'), 1, 1.2); scene.add(seen(g, mat(ROOF_V, DAB_F, { ...lay, uniforms: { ...S, uBig: { value: new T.Vector2(main ? .41 : near(s.r) ? .38 : .50, main ? .072 : near(s.r) ? .078 : .115) } } }), s.M, 20)) }

  // кроны: мазки листвы вокруг тёмной сердцевины
  const LEAF_V = DAB_V + /* glsl */`in vec3 iC, iU, iN; in vec2 iA; uniform vec4 uLeaf; uniform vec3 uDark, uMid, uTop; void main() { mat3 M = mat3(modelMatrix); vec3 A = (modelMatrix * vec4(iC * uLeaf.x, 1.)).xyz, N = normalize(M * iN), r = h13(iC.x * 91.3 + iC.y * 57.7 + iC.z * 23.9); vec3 X = normalize(normalize(M * iU) + vec3(r.x - .5, -uLeaf.w, r.y - .5)); float vis = sunAt(A + N * .45) * cloud(A.xz); A += vec3(.6, .1, .8) * sin(uTime * 1.2 + A.x * .5 + A.z * .4) * .04 * sat(A.y * .2);
    float up = sat(N.y * .5 + .5) * iA.y; vec3 a = mix(uDark, uMid, smoothstep(.15, .7, up + .3 * (r.z - .5))); a = mix(a, uTop, step(.70, r.y) * up); vC = paint(a, normalize(N + vec3(0., .35, 0.) + uSun * .25), vis, .30 + .70 * iA.y, r.xz, A); put(A, X, N, uLeaf.y * (.7 + .6 * r.z), uLeaf.z * (.7 + .6 * r.x), .62, .10, r.x, vec3(0.)); }`
  const kinds = { oak2: [.32, .30, .112, .25, '#24402e', '#4a6a2c', '#8f8a34'], apple1: [.20, .215, .097, .3, '#2e4c2c', '#5f7834', '#a59a40'], willow3: [.14, .42, .105, 1.3, '#3a5644', '#6b7d42', '#a89a50'], birch5: [.20, .40, .12, .9, '#3c5838', '#738640', '#b09c4a'] }; const kind = n => kinds[n] || kinds[n.replace(/\d/, '') === 'apple' ? 'apple1' : 'willow3']; const L3 = h => new T.Vector3(...lin(h)); const leafM = {}; const blobM = {}
  for (const { r, M } of trees(D)) {
    const k = kind(r.m); const p = D.plants; const L = p.head[r.m + '.leaf']; const far = near(r) ? 1 : .6; const id = r.m + far; const I = (x, n) => p.at(r.m + '.' + x, n, T.InstancedBufferAttribute); leafM[id] = leafM[id] || mat(LEAF_V, DAB_F, { ...lay, uniforms: { ...S, uLeaf: { value: new T.Vector4(L.ps, k[1] / Math.sqrt(far), k[2] / Math.sqrt(far), k[3]) }, uDark: { value: L3(k[4]) }, uMid: { value: L3(k[5]) }, uTop: { value: L3(k[6]) } } })
    scene.add(seen(ball(inst({ iC: I('lc'), iU: I('lu'), iN: I('ln'), iA: I('la') }, QUAD, Math.round(L.n * k[0] * far)), p.arr(r.m + '.lc'), L.ps / 32767, 1.2), leafM[id], M, 22)); blobM[r.m] = blobM[r.m] || mat(BLOB_V, BLOB_F, { uniforms: { ...S, uTone: { value: L3(k[4]) } } }); scene.add(still(blob(D, r.m), blobM[r.m], M, 24))
  }

  // земля: трава, рожь, колея, дальние поля
  const rnd = rng(7); const near_ = pixels(D.maps.gn, 512); const mid = pixels(D.maps.gm, 1024); const grab = (x, z) => { const bx = x - 2; const by = -z - 8; const e = Math.max(Math.abs(bx), Math.abs(by)); const [a, n, s] = e < 62 ? [near_, 512, 128] : [mid, 1024, 832]; const k = (Math.floor((by / s + .5) * n) * n + Math.floor((bx / s + .5) * n)) * 4; return [a[k], a[k + 1], a[k + 2]].map(v => (v / 255) ** 2.2) }
  const P = ['#4d6a2c', '#6c7c2f', '#94873a', '#3d6238', '#bb9c48', '#315a4c'].map(lin); const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); const up = new Dabs(); const flat = new Dabs(); land.crops()
  const field = (x, z) => { const [n] = D.land.pk.head.crop_grid; const i = Math.floor(x - 2 + n / 2); const j = Math.floor(-z - 8 + n / 2); return i < 0 || j < 0 || i >= n || j >= n ? 0 : land.grow[j * n + i] }
  for (const [r0, r1, dens, s] of [[0, 38, 22, .66], [38, 70, 7.5, .96], [70, 120, 1.7, 1.8], [120, 215, .36, 3.6], [215, 420, .07, 7]]) for (let i = 0, n = Math.PI * (r1 * r1 - r0 * r0) * dens; i < n; i++) {
    const a = rnd() * 6.2832; const R = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * rnd()); const x = 2 + R * Math.cos(a); const z = -4 - R * Math.sin(a); const [cv, k, hi] = land.cover(x, z); const y = land.height(x, z); const u = rnd(); const v = rnd(); const f = field(x, z); const big = fbm(x * .06 + 5, z * .06, 3); const sml = noise(x * .45, z * .45)
    if (f) { const c = f === 1 ? mix(lin('#d89a30'), lin('#f3cf6a'), u * u) : f === 2 ? mix(lin('#b9ac5e'), lin('#ded392'), u) : mix(lin('#4c7434'), lin('#84994a'), u); const H = [0, 1.35, .8, 1.35][f]; const lay_ = v > .45; if (lay_) flat.add(x, y + H * .98 + .05, z, .95, .05, .28 + .3 * (u - .5), 0, 1, 0, .62 * s, .12 * s, c, u); else up.add(x, y + H * .82, z, .22 + .3 * (u - .5), 1, .16, .3, .4, .8, .40 * Math.min(s, 1.6), .075 * s, c, u, .9) } else if (k === 0 && cv > .3 + .5 * v) {
      let c = mix(P[Math.floor(clamp(big * 2.6 - .5, 0, 1.99))], P[Math.floor(clamp(big * 2.6 - .5, 0, 1.99)) + 1], clamp(sml * 1.4 - .2)); if (u > .86) c = P[4]; else if (u < .16) c = P[5]; const h = (.26 + .30 * hi + .26 * sml) * Math.min(s * 1.15, 2.2); const ln = .25 + 1.25 * noise(x * .10 + 9, z * .10); up.add(x, y + h * .55, z, .75 * ln + .7 * (v - .5), 1, .40 * ln + .5 * (u - .5), .2, .6, .8, h, (.045 + .055 * u * u + .03 * v) * s, c, u, .50 + .50 * sml)
    } else if (R > 38 || u < .5) { const n = land.normal(x, z); const c = grab(x, z).map((q, i) => q * [1.35, 1.12, 1.10][i] * (.85 + .4 * u)); const t = noise(x * .05, z * .05) * 1.6 - .5; const e = 1e-3; let dx = Math.cos(t); let dz = Math.sin(t) * .7; if (R < 70) { const g = [land.cover(x + 1.1, z)[0] - land.cover(x - 1.1, z)[0], land.cover(x, z + 1.1)[0] - land.cover(x, z - 1.1)[0]]; const l = Math.hypot(...g); if (l > .25) { dx = -g[1] / l; dz = g[0] / l } } flat.add(x, y + .03 + .04 * v, z, dx, -(n.x * dx + n.z * dz) / n.y + e, dz, n.x, n.y, n.z, .58 * s, .12 * s, c, u) }
  }
  const DV = DAB_V + /* glsl */`in vec4 iP, iD, iN, iC; uniform float uFace; void main() { vec3 A = iP.xyz, X = normalize(iD.xyz), N = normalize(iN.xyz), r = h13(iP.w * 531.7 + A.x); float vis = sunAt(A + vec3(0., .30, 0.)) * cloud(A.xz); vec3 n = uFace > .5 ? normalize(vec3(0., .75, 0.) + uSun * .75) : N; vC = paint(iC.rgb * 1.10, n, vis, iC.a, mix(vec2(.5), r.xy, .75), A); float sw = uFace * position.x * .5 + .5 * uFace; put(A, X, N, iD.w, iN.w, uFace * .9, .05 + .10 * r.z, r.z, vec3(.8, 0., .55) * sw * (.03 + .05 * sin(uTime * 1.4 + A.x * .3 + A.z * .2)) * iD.w); }`
  const um = tiles(up, mat(DV, DAB_F, { ...lay, shadow: false, uniforms: { ...S, uRoot: { value: .42 }, uFace: { value: 1 } } }), 40); const fm = tiles(flat, mat(DV, DAB_F, { ...lay, shadow: false, uniforms: { ...S, uFace: { value: 0 } } }), 45); scene.add(...um, ...fm)

  // дальний лес и дым из труб
  const wood = new Dabs(); const F = D.forest; for (let i = 0; i < F.length; i += 6) { const s = F[i + 3] * (F[i + 5] === 2 ? 6 : 6.6); const g = mix(lin('#33513a'), lin('#61793f'), rnd()); for (let j = 0; j < 5; j++) { const a = rnd() * 6.28; const q = rnd() * .5; const t = rnd() - .5; wood.add(F[i] + Math.cos(a) * s * q, F[i + 1] + s * (.45 + .75 * rnd() * (1 - q)), F[i + 2] + Math.sin(a) * s * q, Math.cos(a) * .8, t, Math.sin(a) * .8, 0, .8, .6, s * (.42 + .2 * rnd()), s * .26, mix(g, lin('#a8a24c'), rnd() > .8 ? .5 : 0), rnd(), .8) } }
  for (const r of D.rows) if (r.m === 'suslon') for (let j = 0; j < 3; j++) wood.add(r.x + (rnd() - .5) * .6, r.z + .75, -r.y + (rnd() - .5) * .6, (rnd() - .5) * .6, 1, 0, 0, .8, .6, .85, .34, lin(j ? '#c9983f' : '#e8c070'), rnd(), .9); scene.add(...tiles(wood, mat(DV, DAB_F, { ...lay, shadow: false, uniforms: { ...S, uRoot: { value: .1 }, uFace: { value: 1 } } }), 48)); const smoke = new Dabs(); for (const c of chimneys(D)) for (let i = 0; i < 15; i++) { const t = i / 14; const w = .25 + 1.15 * t; smoke.add(c.x + 5.2 * t * t + (rnd() - .5) * w * .6, c.y + .3 + 5.4 * t - 1.0 * t * t, c.z + 1.0 * t * t + (rnd() - .5) * w * .5, .35 + 1.3 * t, 1 - .55 * t, .2, 0, .4, .9, 1.1 * (.40 + .70 * t), .13 + .30 * t, [.70, .62, .66], rnd(), 1 - .6 * t) }
  const SF = DAB_F.replace('o = vec4(vC *', 'o = vec4(vC * vec3(1.02, 1., 1.) *').replace('smoothstep(.22, .62, b.r)', 'smoothstep(.22, .9, b.r) * .17'); scene.add(smoke.mesh(mat(DV, SF, { shadow: false, transparent: true, depthWrite: false, uniforms: { ...S, uFace: { value: 1 } } }), 90))

  // небо: 14 тысяч мазков, рисуются последними и только там, где небо видно
  const sky = []; for (const [n, e0, e1, w0, w1] of [[1400, .0, 1.5, .16, .26], [5200, -.05, .75, .075, .12], [7600, -.05, .36, .040, .070]]) for (let i = 0; i < n; i++) sky.push(rnd() * 6.2832, e0 + (e1 - e0) * rnd(), rnd(), w0 + (w1 - w0) * rnd()); const sg = inst({ iA: new T.InstancedBufferAttribute(new Float32Array(sky), 4) }, QUAD, sky.length / 4); const sm = still(sg, mat(SKY_V, DAB_F, { ...lay, shadow: false, depthWrite: false, uniforms: S }), null, 71)
  scene.add(full(LIGHT + SKY + 'void main() { o = vec4(toS(curve(heaven(normalize(vD)))), 1.); }', S, 70), sm)

  const sh = shadowMap(renderer, scene, new T.Box3(V(-78, -3, -124), V(46, 30, 34)), 4096); let rt = null; let half = null
  const nz = new Uint8Array(64 * 64 * 4).map(() => rnd() * 256); const noiseT = data(nz, 64, 64, T.RGBAFormat, T.UnsignedByteType, T.LinearFilter); noiseT.wrapS = noiseT.wrapT = T.RepeatWrapping
  const step = { value: new T.Vector2() }; const block = new Pass(BLOCK, { uImg: { value: null }, uStep: step }); const post = new Pass(POST, { uImg: { value: null }, uBlk: { value: null }, uDep: { value: null }, uNz: { value: noiseT }, uRes: { value: new T.Vector2() }, uStep: step, uInv: { value: new T.Matrix4() } })
  return {
    size (w, h) { if (rt && rt.width === w && rt.height === h) return; if (rt) { rt.depthTexture.dispose(); rt.dispose(); half.dispose() } rt = target(w, h); half = target(w, h, 0, false); block.u.uImg.value = post.u.uImg.value = rt.texture; post.u.uBlk.value = half.texture; post.u.uDep.value = rt.depthTexture; post.u.uRes.value.set(w, h); const s = Math.max(h / 1000 * .72, .75); step.value.set(s / w, s / h) },
    draw () { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); block.run(renderer, half); post.u.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); post.run(renderer) },
    // реже мазки на земле, если ноутбук не успевает
    thin (k) { for (const m of [...um, ...fm]) m.geometry.instanceCount = Math.ceil(m.userData.full * k) }, sh, post, block
  }
}

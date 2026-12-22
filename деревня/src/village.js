// Деревня одного года, собранная из списка построек и карты, в утверждённом виде «ожившая живопись».
import { T, U, V, Dabs, LAY, Pass, clamp, col, data, depth, full, lin, mat, mirror, rng, shadowMap, still, sunDir, target, tex } from './core.js'
import { Land, LAND, SOFT } from './land.js'
import { Crowns, SKY, fluff, leafPaint, leafShade, meadow, ripples, roof, setMat, setShade, sky, smoke } from './strokes.js'
import { look as lookOf } from './years.js'

const CLIP = '\n#ifdef MIRROR\nif (vP.y < uClip) discard;\n#endif\n'
const GROUND_V = 'in vec3 position; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
const GROUND_F = LAND + SOFT + 'in vec3 vP; out vec4 o; void main() {' + CLIP + /* glsl */`
  float d = distance(vP, uEye); vec3 k = daub(vP.xz, d), a = tune(mapSoft(vP.xz + (k.rb - .5) * min(d * .05, 9.), 1.5)); vec3 n = slope(relief(vP.xz)); float vis = sunSoft(vP + vec3(0., .12, 0.), .14) * cloud(vP.xz); o = vec4(paint(a, normalize(n + vec3(0., .4, 0.)), vis, .95, k.rb, vP), 1.); }`
// постройки: цвет крупными мазками вдоль стены
const SOLID_V = 'in vec4 position, aN, aC; out vec3 vP, vN, vC; out float vA; void main() { vec4 w = modelMatrix * vec4(position.xyz, 1.); vP = w.xyz; vN = aN.xyz; vC = toLin(aC.rgb); vA = aC.a; gl_Position = projectionMatrix * viewMatrix * w; }'
const SOLID_F = 'in vec3 vP, vN, vC; in float vA; out vec4 o; void main() {' + CLIP + /* glsl */`
  vec3 n = normalize(vN), E = uEye - vP; if (dot(n, E) < 0.) n = -n; vec2 q = abs(n.y) > .75 ? vP.xz : vec2(abs(n.x) > abs(n.z) ? vP.z : vP.x, vP.y); vec3 k = texture(uDaub, q / 4.2).rgb; float g = dot(vC, vec3(.33)); vec3 a = mix(vec3(g), vC, 1.18) * vec3(1.16, 1.06, 1.) + vec3(.012, .009, .016);
  float vis = sunSoft(vP + n * .12, .07) * cloud(vP.xz); o = vec4(paint(a, n, vis, mix(.45, 1., vA), mix(vec2(.5), k.rb, .85), vP), 1.); }`
// то, что повторяется много раз: фигуры, стволы, сердцевины крон. iT место и рост, iR поворот
const HERD = 'in vec4 iT; in vec2 iR; vec3 turn(vec3 p) { return vec3(p.x * iR.x + p.z * iR.y, p.y, p.z * iR.x - p.x * iR.y); }'
const FOLK_V = HERD + 'in vec3 position; in vec4 aN, aC; out vec3 vP, vN, vC; out float vA; void main() { vP = turn(position) * iT.w + iT.xyz; vN = turn(aN.xyz); vC = toLin(aC.rgb) * 1.25; vA = 1.; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }'
const WOOD_V = HERD + 'in vec3 position; in vec4 aN; in vec2 aA; uniform vec3 uBark; uniform float uBirch; out vec3 vP, vN, vC; out float vA; void main() { vP = turn(position) * iT.w + iT.xyz; vN = turn(aN.xyz); float s = step(.62, vn(vec2(position.y * 3.1, atan(aN.x, aN.z) * 1.4))) * uBirch; vC = uBark * (.7 + .6 * aA.x) * (1. - .75 * s); vA = aA.y * .8; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }'
const CORE_V = HERD + 'in vec3 position; in vec4 aN; uniform vec3 uTone; out vec3 vP, vN, vC; out float vA; void main() { vP = turn(position) * .93 * iT.w + iT.xyz; vN = turn(aN.xyz); vC = uTone; vA = 1.; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }'
const CORE_F = 'in vec3 vP, vN, vC; in float vA; out vec4 o; void main() {' + CLIP + 'vec3 n = normalize(vN), k = texture(uDaub, vec2(vP.x + vP.z, vP.y) / 6.).rgb; o = vec4(paint(vC, n, sunAt(vP + n * .5) * .55 * cloud(vP.xz), .62, k.rb, vP), 1.); }'
const POND_V = 'in vec3 position; out vec3 vP; out vec4 vQ; void main() { vP = position; vQ = projectionMatrix * viewMatrix * vec4(position, 1.); gl_Position = vQ; }'
const POND_F = 'in vec3 vP; in vec4 vQ; out vec4 o; uniform sampler2D uMirror; uniform vec3 uDeep; void main() { vec2 u = vQ.xy / vQ.w * .5 + .5; vec3 k = daub(vP.xz * vec2(.35, 1.), distance(vP, uEye)), E = normalize(uEye - vP), r = vec3(0.); for (int i = -2; i <= 2; i++) r += textureLod(uMirror, clamp(u + vec2((k.r - .5) * .012, float(i) * .009 + (k.b - .5) * .03), .004, .996), 0.).rgb; o = vec4(mix(uDeep, r / 5., mix(.42, .92, pow(1. - sat(E.y), 3.))) * (.90 + .16 * k.g), 1.); }'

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

const geometry = (pk, key, extra = {}, count = 0) => { const g = new T.BufferGeometry(); g.setAttribute('position', pk.at(key + 'p')); g.setAttribute('aN', pk.at(key + 'n')); for (const [k, v] of Object.entries(extra)) g.setAttribute(k, pk.at(v)); const i = pk.at(key + 'i'); g.setIndex(count ? new T.BufferAttribute(i.array.slice(0, count * 3), 1) : i); return g }

// стая одинаковых предметов: вблизи подробная сетка, вдали простая, за кадром не рисуются
class Herd {
  constructor (levels, list, mid, radius, material, order) {
    this.list = list.map(([x, y, z, rz, s]) => ({ at: [x, z, -y, s], r: [Math.cos(rz), Math.sin(rz)], ball: new T.Sphere(V(x, z + mid * s, -y), radius * s) })); this.levels = levels.map(([g, far]) => {
      const q = new T.InstancedBufferGeometry(); q.setIndex(g.index); for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); const at = new T.InstancedBufferAttribute(new Float32Array(list.length * 4), 4); const r = new T.InstancedBufferAttribute(new Float32Array(list.length * 2), 2); at.setUsage(T.DynamicDrawUsage); r.setUsage(T.DynamicDrawUsage); q.setAttribute('iT', at); q.setAttribute('iR', r); q.instanceCount = 0; const m = still(q, material, order); m.visible = false; return { m, at, r, far, key: '', ids: [] }
    })
  }
  put (l) { const key = l.ids.join(); if (key !== l.key) { l.key = key; l.ids.forEach((i, k) => { l.at.set(this.list[i].at, k * 4); l.r.set(this.list[i].r, k * 2) }); l.at.needsUpdate = l.r.needsUpdate = true; l.m.geometry.instanceCount = l.ids.length } l.m.visible = l.ids.length > 0 }
  pick (eye, frustum) { for (const l of this.levels) l.ids.length = 0; this.list.forEach((t, i) => { if (!frustum.intersectsSphere(t.ball)) return; const d = t.ball.center.distanceTo(eye) - t.ball.radius; const l = this.levels.find(q => d < q.far); if (l) l.ids.push(i) }); for (const l of this.levels) this.put(l) }
  all (level, material) { const h = new Herd([[this.levels[level].m.geometry, 1e9]], [], 0, 0, material, 10); h.list = this.list; const l = h.levels[0]; l.at.array = new Float32Array(this.list.length * 4); l.at.count = this.list.length; l.r.array = new Float32Array(this.list.length * 2); l.r.count = this.list.length; l.ids = this.list.map((_, i) => i); h.put(l); return l.m }
}

export default async function village ({ renderer, scene, camera, year, pk, plants, rows, maps }) {
  const look = lookOf(year); const L = look.light; const v = a => V(...a); U.uSun.value.copy(sunDir(...look.sun)); U.uSunC.value = v(L.sun); U.uSkyC.value = v(L.sky); U.uLowC.value = v(L.low); U.uHazeA.value = v(L.hazeFar); U.uHazeB.value = v(L.hazeSun); U.uHaze.value = v(L.haze); U.uShade.value = L.shade; U.uSail.value.set(...L.clouds)
  U.uBrush.value = tex(maps.brush, { wrap: T.ClampToEdgeWrapping, aniso: 4 }); U.uDaub.value = tex(maps.daub); U.uFluff.value = fluff()
  const land = new Land(pk); const G = land.uniforms(maps.near, maps.far, look.rich); const shade = new T.Scene(); const glass = new T.Scene(); const picks = []; const add = (...m) => scene.add(...m)

  // ---- земля
  const ground = land.meshes(mat(GROUND_V, GROUND_F, { uniforms: G }), 0.08); add(...ground); const groundM = mirror(GROUND_V, GROUND_F, { uniforms: G }); for (const g of ground) glass.add(still(g.geometry, groundM, 60))
  const grass = meadow(land, G, look); add(...grass.map(r => r.m))

  // ---- постройки: идём по списку, берём те, что стоят в этом году, и ставим их готовые тела
  const here = rows.filter(r => r['обычно'] && (r['с'] || 0) <= year && (r['по'] === null || year <= r['по'])); const model = new Map(pk.head.objects.map(o => [o.id, o])); const lost = here.filter(r => !model.has(r.id)); if (lost.length) console.warn('Нет тел для построек:', lost.map(r => r.id).join(', '))
  const solid = mat(SOLID_V, SOLID_F); const solidM = mirror(SOLID_V, SOLID_F); const solidS = depth(SOLID_V); const roofs = []
  for (const o of [...here.map(r => model.get(r.id)).filter(Boolean), model.get(null)]) {
    const key = o.id || 'общее'; if (o.solid) { const g = geometry(pk, key + '.', { aC: key + '.c' }); g.boundingSphere = new T.Sphere(V(0, 0, 0), 1.74); for (const [s, m] of [[scene, solid], [glass, solidM], [shade, solidS]]) { const q = still(g, m, 10); q.frustumCulled = true; q.matrix.makeScale(o.solid.half, o.solid.half, o.solid.half).setPosition(...o.solid.mid.map((c, i) => c + o.at[i])); q.matrixWorldNeedsUpdate = true; s.add(q) } }
    if (o.straw) { const r = roof(pk, key, o); roofs.push(r); add(r.m) }
  }

  // ---- плетни и колья: горизонтальные мазки лозы между стойками
  const r = rng(5); const wattle = new Dabs(); const twig = ['#8b6c48', '#6b5236', '#a98a60', '#5b4631'].map(lin)
  for (const [x, y, z, rz, tilt, len] of pk.head.fence) {
    const c = Math.cos(rz); const s = Math.sin(rz); const at = (u, h) => [x + c * u, z + h + Math.sin(-tilt) * u, -(y + s * u)]
    for (let j = 0; j < 11; j++) for (let i = 0; i < 3; i++) { const p = at((i + 0.5 + (r() - 0.5) * 0.5) * len / 3, 0.1 + j * 0.105 + (r() - 0.5) * 0.05); wattle.add(...p, c, -tilt + (r() - 0.5) * 0.16, -s, s, 0.12, c, len * 0.24, 0.062, twig[Math.floor(r() * 4)], r(), 0.45 + 0.05 * j) }
    for (let i = 0; i < 4; i++) { const p = at((i + 0.3) * len / 4, 0.68); wattle.add(...p, (r() - 0.5) * 0.12, 1, (r() - 0.5) * 0.12, s, 0, c, 0.62 + 0.16 * r(), 0.045, twig[i % 2 ? 3 : 2], r(), 0.9) }
  }
  const cell = q => (x, z) => Math.floor(x / q) * 1000 + Math.floor(z / q); if (wattle.p.length) { add(...wattle.tiles(setMat(0.35, 0), 25, cell(48))); shade.add(...wattle.tiles(setShade(0.35), 25, cell(400))) }

  // ---- деревья: ствол, тёмная сердцевина, мазки листвы
  const crowns = []; const BARK = { oak: '#5d4c3c', apple: '#6d5d4b', willow: '#6e604c', birch: '#ddd8ca' }
  for (const [name, list] of Object.entries(pk.head.trees)) {
    const k = name.replace(/\d/, ''); const I = plants.head.kinds[name]; const K = name + '.'; const place = list.map(([x, y, z, s, rz]) => [x, y, z, rz, s]); const tone = col(look.leaves[k][0]).lerp(col(look.leaves[k][1]), 0.22); const bark = { uBark: { value: col(BARK[k]) }, uBirch: { value: k === 'birch' ? 1 : 0 } }; const ball = [I.oval[1], Math.hypot(I.oval[3], I.oval[4]) * 1.1]
    const g = f => geometry(plants, K + 'w', { aA: K + 'wa' }, Math.ceil(I.wood * f)); const wood = new Herd([[g(1), 55], [g(0.3), 130], [g(0.1), 420]], place, I.oval[1] * 0.6, I.ps, mat(WOOD_V, SOLID_F, { uniforms: bark }), 12); const coreU = { uTone: { value: tone } }
    const core = new Herd([[geometry(plants, K + 'b'), 60], [geometry(plants, K + 'f'), 1e9]], place, ...ball, mat(CORE_V, CORE_F, { uniforms: coreU }), 24); const leaf = new Crowns(plants, name, list, look); crowns.push(leaf); picks.push(wood, core)
    add(...wood.levels.map(l => l.m), ...core.levels.map(l => l.m), ...leaf.draws.map(b => b.m)); shade.add(wood.all(1, depth(WOOD_V, { uniforms: bark })), core.all(1, depth(CORE_V, { uniforms: coreU })), ...leaf.all(0.3, leafShade)); glass.add(core.all(1, mirror(CORE_V, CORE_F, { uniforms: coreU })), ...leaf.all(Math.min(0.1, 260 / I.n), u => leafPaint(mirror, u)))
  }

  // ---- люди и скотина простыми фигурами, для масштаба
  const folk = mat(FOLK_V, SOLID_F); const folkS = depth(FOLK_V); const folkM = mirror(FOLK_V, SOLID_F); for (const [name, list] of Object.entries(pk.head.figures)) { const k = 'fig.' + name; const h = new Herd([[geometry(pk, k + '.', { aC: k + '.c' }), 55], [geometry(pk, k + '.far.', { aC: k + '.far.c' }), 330]], list, 0.9, 1.6, folk, 14); picks.push(h); add(...h.levels.map(l => l.m)); shade.add(h.all(0, folkS)); if (/goose|horse|man|cow/.test(name)) glass.add(h.all(1, folkM)) }

  // ---- дальний лес: по пять крупных мазков на дерево
  const wood = new Dabs(); const F = pk.arr('forest'); const [dark, mid, top] = look.leaves.oak.slice(0, 3).map(lin); const mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t)
  for (let i = 0; i < F.length; i += 4) { const s = F[i + 3] * 6.4; const g = mix(mix(dark, mid, 0.25), mid, r()); for (let j = 0; j < 5; j++) { const a = r() * 6.28; const q = r() * 0.5; wood.add(F[i] + Math.cos(a) * s * q, F[i + 1] + s * (0.45 + 0.75 * r() * (1 - q)), F[i + 2] + Math.sin(a) * s * q, Math.cos(a) * 0.8, r() - 0.5, Math.sin(a) * 0.8, 0, 0.8, 0.6, s * (0.42 + 0.2 * r()), s * 0.26, r() > 0.8 ? mix(g, top, 0.5) : g, r(), 0.8) } }
  const woods = wood.tiles(setMat(0.9, 0.1), 48, (x, z) => Math.floor((Math.atan2(x, z) + Math.PI) * 2.2) * 10 + (Math.hypot(x, z) > 700 ? 1 : 0)); add(...woods); const woodM = setMat(0.9, 0.1); for (const m of woods) { const q = still(m.geometry, woodM, 48); q.frustumCulled = true; glass.add(q) }

  // ---- небо и дым
  const dome = 'void main() { o = vec4(toS(curve(heaven(normalize(vD)))), 1.); }'; add(full(SKY + dome, {}, 70), sky(), smoke(pk.head.smoke)); glass.add(full(SKY + dome, {}, 70))

  // ---- пруд: отражение рисуем отдельно и мельче, а вода берёт из него цвет мазками
  const shine = target(512, 320, 0); const water = { uMirror: { value: shine.texture }, uDeep: { value: V(0.17, 0.21, 0.17) } }; const pond = land.pond; const wp = []; for (const [y0, y1, x0, x1] of pond) wp.push(x0 - 3, land.water, -y0, x1 + 3, land.water, -y0, x1 + 3, land.water, -y1, x0 - 3, land.water, -y0, x1 + 3, land.water, -y1, x0 - 3, land.water, -y1); const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(new Float32Array(wp), 3)); const lake = still(pg, mat(POND_V, POND_F, { uniforms: water }), 58); add(lake); const waves = ripples(land, G, water); add(...waves.map(w => w.m))
  const lakeBox = new T.Box3().setFromBufferAttribute(pg.attributes.position); const flipped = new T.PerspectiveCamera(); flipped.matrixAutoUpdate = flipped.matrixWorldAutoUpdate = false; const turnOver = new T.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * land.water, 0, 0, 1, 0, 0, 0, 0, 1); U.uClip.value = land.water - 0.02

  // ---- тень солнца, один раз
  const sh = shadowMap(renderer, shade, new T.Box3(V(-150, -9, -240), V(155, 32, 130)), 4096); shade.traverse(o => { if (o.isMesh) o.material.dispose() }); shade.clear()

  let rt = null; let half = null; const rn = rng(1); const noiseT = data(new Uint8Array(64 * 64 * 4).map(() => rn() * 256), 64, 64, { filter: T.LinearFilter, wrap: T.RepeatWrapping })
  const step = { value: new T.Vector2() }; const block = new Pass(BLOCK, { uImg: { value: null }, uStep: step }); const post = new Pass(POST, { uImg: { value: null }, uBlk: { value: null }, uDep: { value: null }, uNz: { value: noiseT }, uRes: { value: new T.Vector2() }, uStep: step, uInv: { value: new T.Matrix4() } })
  const frustum = new T.Frustum(); const VP = new T.Matrix4(); let lush = 1; const eye = V(0, 0, 0)
  return {
    land, look, here, crowns, sh, shine, dense: 1,
    size (w, h) { if (rt && rt.width === w && rt.height === h) return; if (rt) { rt.depthTexture.dispose(); rt.dispose(); half.dispose() } rt = target(w, h); half = target(w, h, 0, false); block.u.uImg.value = post.u.uImg.value = rt.texture; post.u.uBlk.value = half.texture; post.u.uDep.value = rt.depthTexture; post.u.uRes.value.set(w, h); const s = Math.max(h / 1000 * 0.72, 0.75); step.value.set(s / w, s / h); shine.setSize(Math.round(w * 0.36), Math.round(h * 0.36)) },
    pick () { VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(VP); eye.copy(camera.position); const k = lush * this.dense; for (const p of picks) p.pick(eye, frustum); for (const g of grass) g.pick(eye, frustum, k); for (const g of roofs) g.pick(eye, Math.min(k, 1.2)); for (const c of crowns) c.pick(eye, frustum, Math.min(k, 1.3)); lake.visible = frustum.intersectsBox(lakeBox); for (const w of waves) { if (lake.visible) w.pick(eye, frustum, k); else w.m.visible = false } },
    draw () {
      this.pick()
      if (lake.visible) { flipped.projectionMatrix.copy(camera.projectionMatrix); flipped.projectionMatrixInverse.copy(camera.projectionMatrixInverse); flipped.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, turnOver); flipped.matrixWorld.copy(flipped.matrixWorldInverse).invert(); U.uEye.value.set(eye.x, 2 * land.water - eye.y, eye.z); renderer.setRenderTarget(shine); renderer.clear(); renderer.render(glass, flipped); U.uEye.value.copy(eye) }
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); block.run(renderer, half); post.u.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); post.run(renderer)
    },
    // реже мазки, если ноутбук не успевает
    thin (k) { lush = k }
  }
}

// Крупные неподвижные вещи: телеги, поленницы, лодки, пугало, сруб. Тела готовит prep/veshchi.py, здесь: что, где и в каком году стоит.
// Андрей, 23 декабря 2026: нужны детали, на которые ложится взгляд, «чуть покрупнее», «побольше, разнообразнее». Поэтому у каждого двора своё занятие, а одинаковое рядом не повторяется.
// Новому году хватит записи в THINGS. Проверить, что никто сквозь них не ходит: node tools/lyudi.mjs 1898
import { T, V } from './core.js'

const OIL = 24      // метров: сколько вещей склеиваем в одну сетку
const DRAPE = /^(holsty|svinya|yama)/      // лежит по земле, повторяя её бугры
const AFLOAT = /^(lodka|mostki)$/; const PLUMB = /^(golubyatnya|krest|versta|srub|stan|seti|gorshki|pugalo|kacheli|podsolnuhi|malvy|luk|konovyaz|lestnitsa|grabli|borona|koleso|soha|gnezdo|molbert|zontik|pavlin|tsaplya|beryozka|lyulka|lopata)/; const GREEN = /^(podsolnuhi|malvy|tykvy|krest|pugalo|seti|gorshki|golubyatnya|konovyaz|kozly|molbert|holsty|beryozka|lyulka|tsaplya|vedro|koromyslo|lopata)/
// насколько вещь мешает пройти: полуширины по её осям, высота. 0: не мешает. Чего здесь нет, берём по размерам самой вещи
const BULK = { koloda: [0.55, 0.55, 0.9], srub: [2.9, 2.4, 2.2], shalash: [1.6, 1.4, 2.3], kacheli: 0, luk: 0, gnezdo: 0, zontik: 0, malvy: [1.1, 0.25, 1.9], tykvy: [1.2, 1, 0.6], brevna: [2.8, 1, 1.2], mostki: 0, lodka: 0, krest: [0.55, 0.55, 3.8], stol: [1, 1, 1.3], versta: [0.2, 0.2, 3.2], pugalo: [0.3, 0.9, 2.1], golubyatnya: [0.95, 0.85, 4.7], lestnitsa: 0, grabli: [0.8, 0.3, 1.8], koleso: [0.5, 0.2, 1], holsty: [4.6, 1.9, 0.3], beryozka: [0.35, 0.35, 4], lyulka: [0.9, 0.9, 2.3], tsaplya: 0, vedro: [0.2, 0.2, 0.3], koromyslo: 0, lopata: 0, pavlin: [0.6, 1.2, 1.6] }

// [вещь, x, y, куда повёрнута (градусы против часовой, 0 на восток), рост, выше земли на столько метров]
export const THINGS = {
  1898: [
    // первый двор, Жердевы: запасливый хозяин
    ['malvy', 4.7, -3.6, 2, 1.25], ['bochka', 3.1, -3.7, 2], ['polennitsa', 6.4, 0.6, 92], ['koloda', 8.9, 2.6, 40], ['lestnitsa', 7.2, 12.3, -90], ['kadki', 2.2, 6.6, 30, 1.15],
    ['grabli', -5.2, 11.8, 3], ['stol', -8.2, 8.4, 20], ['telega', 20.9, -4.9, 152], ['rozvalni', -14.2, -7.2, 6],
    // старый дуб: качели на суку
    ['kacheli', -15.5, 19.5, 128],
    // соседи и двор под дранкой
    ['podsolnuhi', 21.4, 0.4, 215], ['soha', 28.6, 11.8, -107], ['golubyatnya', 15.8, 25.5, -90], ['gorshki', 17.4, 22.6, 0], ['luk', 18.5, 24.9, -112], ['kadki', 27.4, 22, 60],
    // к4: тачка с огорода
    ['tachka', 4.6, 22.6, 164], ['borona', 2.8, 32, 69],
    // плотник: сруб на продажу, брёвна, козлы
    ['srub', 20, 57.9, 18], ['brevna', 25.6, 62.4, -24], ['kozly', 13, 51.8, 40],
    // изба у колеи и высокая крыша
    ['stupa', -6.5, 42.8, 63], ['koleso', -4.5, 49.4, 63], ['gorshki', 4.4, 58.2, 0], ['tykvy', 12.6, 57.6, 0],
    // над оврагом и дом священника
    ['koryto', -12.6, 61.6, 70], ['uli', 2, 73.4, 25], ['malvy', 2.2, 87, -97], ['stol', -1.6, 86.4, 80],
    // у развилки, бедный двор и изба на подпорках
    ['borona', 44.7, -0, 8], ['podsolnuhi', 28, -8.2, 190], ['koleso', 45.5, -31.2, 24], ['kadki', 53.6, -27, 0], ['lestnitsa', 66.9, -39.2, 180], ['stupa', 65.9, -26.5, 141],
    // богатый двор: возит чужой груз
    ['telega', 54.6, 3.4, -70], ['koryto', 64.4, -6.6, -28], ['polennitsa', 71.8, 6.2, 139], ['kozly', 80.6, -2.6, 30],
    // дом фельдшера: чай под деревом
    ['malvy', 90.5, -8.4, -142], ['stol', 88, -22.4, 30],
    // огород посреди деревни
    ['pugalo', 37.4, 42.6, 200, 1.2], ['tykvy', 31.4, 36.2, 0],
    // задворки, двор с бельём, пасека, конопляник
    ['kozly', 69.6, 16.4, 20], ['luk', 78.3, 20.2, 17], ['stan', 51.4, 58, -38], ['bochka', 43.5, 56.5, 142], ['telega_bez_kolesa', 63, 36.6, 70], ['uli', 98.2, 55, -60],
    ['uli', 101.4, 63, -90], ['polennitsa', 75.6, 56, -1], ['gorshki', 50.6, 71.2, 0], ['soha', 81.7, 86, 33], ['podsolnuhi', 60, 92.6, 200],
    // у пруда: рыбак, баня
    ['seti', -24, -52.4, 4, 1.2], ['vershi', -26.7, -42.7, 13], ['lodka_dnom', 58.6, -59.6, 24], ['polennitsa', 17.2, -54.1, 29], ['kadki', 21.6, -49.6, 0], ['vershi', 61.2, -58, 40],
    ['podsolnuhi', 1.4, -19.4, 200], ['stupa', 27, -42.1, -123], ['yabloki', 62.6, -48.6, 20], ['mostki', -79, -71.6, -90], ['lodka', -75.4, -72.6, -70],
    // сад за оврагом и сторож
    ['shalash', -65.6, -10.2, 14], ['yabloki', -58, -8.6, 40], ['lestnitsa', -55.8, -6.3, -90],
    // за оврагом
    ['golubyatnya', -77, -9.4, 190], ['tykvy', -84.6, 8.6, 0], ['koleso', -77.2, -47.6, 2], ['vershi', -88.4, -51, 0], ['tachka', -101.2, -6, 20], ['telega', -112.6, -34.8, 24],
    ['polennitsa', -114.9, -49.4, 60], ['rozvalni', -121, 10.8, 24], ['luk', -121.9, 16.7, 24], ['kozly', -147.4, -10.6, 0], ['borona', -135.4, 45.6, 50], ['soha', -164.4, 80.3, 41],
    // большая дорога: крест, сломанная телега, постоялый двор, кузница
    ['krest', 77.2, -75, -78], ['telega_bez_kolesa', 86.8, -89.6, 66], ['konovyaz', 115.9, -15.6, -105], ['koryto', 120.4, -8.4, 165], ['stanok_kuznechny', 109.8, -41, -20], ['koleso', 112.9, -48, -108],
    // холм и поле
    ['zhernova', -62.4, 79.6, 20], ['tachka', -84.6, 103.8, -30],
    // гнездо аистов, художник, красный зонтик: ДЕТАЛИ.md, 3, 10, 12
    ['gnezdo', 1.7, -0.45, -60, 1.25, 6.75], ['molbert', 4.5, -121.2, 0], ['zontik', 110.7, -45.3, -18], ['suslon', -57.4, 20.6, 0], ['suslon', -52.2, 20.2, 50], ['suslon', -58.2, 25, 100],
    ['suslon', 154, -28, 0], ['suslon', 155.2, -19, 37], ['suslon', 156.4, -10, 74], ['suslon', 163, -27.2, 111], ['suslon', 164.2, -18.2, 148], ['suslon', 165.4, -9.2, 185],
    ['suslon', 172, -26.4, 222], ['suslon', 173.2, -17.4, 259], ['suslon', 174.4, -8.4, 296], ['suslon', 181, -25.6, 333], ['suslon', 182.2, -16.6, 370], ['suslon', 183.4, -7.6, 407],
    // под усадьбой и дальние дворы
    ['polennitsa', 13.6, 135.1, -115], ['podsolnuhi', 10.6, 131, 200], ['kadki', -13.8, 153.8, 174], ['telega', 17.6, 167.8, 40], ['gorshki', 19.8, 152.6, 0], ['malvy', -29.5, 128.7, 11],
    ['podsolnuhi', 78, -119, 150], ['luk', 82.4, -126.5, -103], ['kozly', 30, -134, 0], ['rozvalni', 146.2, 59, 20], ['tykvy', 150.6, 38.6, 0]
  ]
}

/** где стоит вещь: место, повороты по уклону, матрица */
function stand (land, box, [name, x, y, deg = 0, size = 1, up = 0]) {
  const a = deg * Math.PI / 180; const c = Math.cos(a); const s = Math.sin(a); const at = (u, v) => land.height(x + (u * c - v * s) * size, -(y + (u * s + v * c) * size)); const [[x0, y0], [x1, y1]] = box; const m = new T.Matrix4(); let h; let rx = 0; let ry = 0
  if (AFLOAT.test(name)) h = land.water; else if (PLUMB.test(name) || DRAPE.test(name)) h = at(0, 0) - 0.02; else {
    const u = Math.min(1.6, x1, -x0) * 0.8 || 0.4; const v = Math.min(1.6, y1, -y0) * 0.8 || 0.4; const f = at(u, 0); const b = at(-u, 0); const l = at(0, v); const r = at(0, -v); h = (f + b + l + r) / 4; ry = Math.atan2(f - b, 2 * u * size); rx = Math.atan2(l - r, 2 * v * size)
  }
  // оси вещи в браузере: x вперёд, y вверх, z вправо
  m.makeRotationY(a).multiply(new T.Matrix4().makeRotationZ(ry)).multiply(new T.Matrix4().makeRotationX(-rx)).scale(V(size, size, size)).setPosition(x, h + up, -y); return { name, x, y, a, size, m, h: h + up }
}

/** объём вещи для камеры и для проверки дорожек, такой же записью, как у построек */
function bulk (box, o) {
  let q = BULK[o.name.replace('_gorshok', '')]; if (q === 0) return null; let cx = 0; let cy = 0; if (!q) { const [[x0, y0], [x1, y1, z1]] = box; q = [(x1 - x0) / 2 * 0.92, (y1 - y0) / 2 * 0.9, z1]; cx = (x0 + x1) / 2; cy = (y0 + y1) / 2 }
  const c = Math.cos(o.a) * o.size; const s = Math.sin(o.a) * o.size; return ['вещь', o.x + cx * c - cy * s, o.y + cx * s + cy * c, o.h, o.h + q[2] * o.size, q[0] * o.size, q[1] * o.size, o.a]
}

/** расставить: где что стоит, какие объёмы мешают пройти. Трава под вещами ложится */
export function lay (pk, land, list) {
  const K = pk.head.veshchi; const all = list.map(q => { if (!K[q[0]]) throw new Error('нет вещи ' + q[0]); return stand(land, K[q[0]].box, q) }); const boxes = all.map(o => bulk(K[o.name].box, o)).filter(Boolean)
  const spots = []; all.forEach(o => {
    if (AFLOAT.test(o.name) || o.name === 'luk' || o.name === 'gnezdo') return; const b = bulk(K[o.name].box, o) || (o.name === 'kacheli' ? [0, o.x + 2.55 * Math.cos(o.a), o.y + 2.55 * Math.sin(o.a), 0, 0, 0.7, 1.1, o.a] : o.name === 'zontik' ? [0, o.x, o.y, 0, 0, 2, 1.4, o.a] : null); if (!b) return
    const green = GREEN.test(o.name); land.trample(b[1], b[2], b[5] + 0.1, b[6] + 0.1, o.a, green ? 0.45 : 0); spots.push([b[1], b[2], b[5] + 0.5, b[6] + 0.5, o.a, green ? 0.35 : 0.72])
  }); return { all, boxes, spots }
}

/** склеить соседние вещи в сетки того же вида, что у построек: точки, волокна, краски и три списка граней */
export function glue (pk, all, land) {
  const K = pk.head.veshchi; const cells = new Map(); for (const o of all) { const k = Math.floor(o.x / OIL) + ',' + Math.floor(o.y / OIL); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o) }
  return [...cells.values()].map(list => {
    const lo = V(1e9, 1e9, 1e9); const hi = V(-1e9, -1e9, -1e9); const p = V(0, 0, 0); const parts = list.map(o => {
      const I = K[o.name]; const soft = DRAPE.test(o.name); const P = pk.arr(o.name + '.p'); const n = P.length / 4; const W = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.set(P[i * 4], P[i * 4 + 1], P[i * 4 + 2]).multiplyScalar(I.half / 32767).applyMatrix4(o.m); if (soft) p.y += land.height(p.x, p.z) - o.h; lo.min(p); hi.max(p); p.toArray(W, i * 3) } return { o, I, P, n, W }
    })
    const mid = lo.clone().add(hi).multiplyScalar(0.5); const half = Math.max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z) / 2; const N = parts.reduce((a, q) => a + q.n, 0); const pos = new Int16Array(N * 4); const nor = new Int8Array(N * 4); const col = new Uint8Array(N * 4); const uv = new Int16Array(N * 2); const steps = [[], [], []]; let from = 0; const r = new T.Matrix3()
    for (const { o, I, P, n, W } of parts) {
      r.getNormalMatrix(o.m); const A = pk.arr(o.name + '.n'); for (let i = 0; i < n; i++) { const k = (from + i) * 4; for (let j = 0; j < 3; j++) pos[k + j] = Math.round((W[i * 3 + j] - mid.getComponent(j)) / half * 32767); pos[k + 3] = P[i * 4 + 3]; p.set(A[i * 4], A[i * 4 + 1], A[i * 4 + 2]).applyMatrix3(r).normalize(); nor[k] = p.x * 127; nor[k + 1] = p.y * 127; nor[k + 2] = p.z * 127 }
      col.set(pk.arr(o.name + '.c'), from * 4); uv.set(pk.arr(o.name + '.u'), from * 2); const X = pk.arr(o.name + '.i'); let at = 0; I.n.forEach((c, l) => { for (let i = at; i < at + c * 3; i++) steps[l].push(X[i] + from); at += c * 3 }); from += n
    }
    const g = new T.BufferGeometry(); const put = (k, a, c, norm) => g.setAttribute(k, new T.BufferAttribute(a, c, norm)); put('position', pos, 4, true); put('aN', nor, 4, true); put('aC', col, 4, true); put('aU', uv, 2, false); const idx = steps.flat(); g.setIndex(new T.BufferAttribute(N > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); g.boundingSphere = new T.Sphere(V(0, 0, 0), 1.74)
    return { g, at: [0, 0, 0], solid: { mid: mid.toArray(), half, n: steps.map(q => q.length / 3) } }
  })
}

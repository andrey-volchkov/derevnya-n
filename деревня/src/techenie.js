// Свет, который течёт: между наборами красок (как у nebo.plain) идём одним движением, без остановки у каждого.
// blend со smooth в каждой паре тормозит у каждого ключа, и глаз видит столько толчков, сколько ключей. Здесь скорость у ключей общая для соседей, поэтому ключ только направляет, а не останавливает; дальше крайних красок не заносит.
//   const way = new Techenie([[0, вечер], [7, сумерки], [12, ночь]]); way.at(9.3)      // набор красок на этой секунде
// Краски ведём на глаз, а не по силе света: поровну светлеет картинка, а не число.
const POW = 2.2; const KEEP = new Set(['uHaze', 'uMist', 'uShade', 'uLamp', 'uFall'])
const list = m => Object.entries(m).flatMap(([n, v]) => { const a = Array.isArray(v) ? v.flat() : [v]; return KEEP.has(n) ? a : a.map(x => Math.max(x, 0) ** (1 / POW)) })

export class Techenie {
  constructor (keys) {
    const names = Object.keys(keys[0][1]); this.keys = keys.map(([t, m]) => [t, list(Object.fromEntries(names.map(n => [n, m[n]])))]); this.like = keys[0][1]
    // наклон у каждого ключа: средний между соседними участками, а на перегибе и по краям ноль
    const K = this.keys; const rate = i => K[i][1].map((x, j) => (K[i + 1][1][j] - x) / (K[i + 1][0] - K[i][0])); const R = K.slice(1).map((_, i) => rate(i))
    this.tilt = K.map((_, i) => K[0][1].map((_, j) => { if (!i || i === K.length - 1) return 0; const [a, b] = [R[i - 1][j], R[i][j]]; if (a * b <= 0) return 0; const [h, g] = [K[i][0] - K[i - 1][0], K[i + 1][0] - K[i][0]]; return 3 * (h + g) / ((2 * g + h) / a + (g + 2 * h) / b) }))
  }
  at (t) {
    const { keys: K, tilt } = this; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0]; const u = Math.min(1, Math.max(0, (t - K[i][0]) / h)); const u2 = u * u; const u3 = u2 * u
    const [A, B, p, q] = [K[i][1], K[i + 1][1], tilt[i], tilt[i + 1]]; const a = A.map((x, j) => x * (2 * u3 - 3 * u2 + 1) + p[j] * h * (u3 - 2 * u2 + u) + B[j] * (3 * u2 - 2 * u3) + q[j] * h * (u3 - u2)); let at = 0
    return Object.fromEntries(Object.entries(this.like).map(([n, v]) => { const f = KEEP.has(n) ? () => a[at++] : () => Math.max(0, a[at++]) ** POW; return [n, Array.isArray(v) ? v.map(c => Array.isArray(c) ? c.map(f) : f()) : f()] }))
  }
}

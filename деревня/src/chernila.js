// Рукописные фразы, которые проступают прямо в краске картины, как чернила в бумаге. Рисует их последний проход (POST в village.js), здесь только раскладка.
//   const ink = new Ink(); ink.lay(['Первая фраза.', 'Вторая.'], [0.06, 0.12, 0.40, 0.76]); ink.show(1.5)      // фразы, место на экране: слева, сверху, ширина, высота, доли; показать первую целиком и половину второй
// Не поместились все: старые уходят, и лист начинается заново (leaf у каждой фразы).
import { T, clamp } from './core.js'
import { PAGE } from './village.js'

const FACE = 'Marck Script'; const LINE = 1.24; const GAP = 0.52; const MOST = 15      // высота строки и промежуток между фразами, доли кегля
export const hand = () => Promise.all(['Май', 'May'].map(s => document.fonts.load(`40px "${FACE}"`, s))).catch(() => {})

export class Ink {
  constructor () { this.key = ''; this.tex = null; this.leaf = -1 }
  /** soft: насколько широко проступает: 0.6 вся фраза понемногу, 0.05 будто пишет перо. size: кегль при высоте экрана 1080. breaks: номера фраз, с которых лист начинается заново */
  lay (words, box, { size = 44, soft = 0.62, center = false, old = 1, breaks = [] } = {}) {
    this.o = { words, box, size, soft, center, old, breaks }; const W = innerWidth; const H = innerHeight; const [x, y, w, h] = box; const dense = Math.min(devicePixelRatio || 1, 2); const u = Math.max(Math.min(W / 1920, H / 1080), 0.5)
    let px = Math.max(size * u, 21); const c = this.canvas ??= document.createElement('canvas'); const g = this.g ??= c.getContext('2d', { willReadFrequently: true }); const wide = w * W; const high = h * H
    const split = px => { g.font = `${px}px "${FACE}"`; const space = px * 0.27; return words.map(text => { const rows = [[]]; let at = 0; for (const word of text.split(' ')) { const l = g.measureText(word).width; if (at && at + l > wide * 0.985) { rows.push([]); at = 0 } rows.at(-1).push([word, at, l]); at += l + space } return rows }) }
    // длинный текст чуть мельчим, но не мельче, чем читается
    let rows = split(px); const tall = r => { let most = 0; let s = 0; r.forEach((q, i) => { if (breaks.includes(i)) s = 0; s += (q.length * LINE + GAP) * px; most = Math.max(most, s) }); return most }; while (tall(rows) > high && px > Math.max(size * u * 0.86, 21)) { px *= 0.97; rows = split(px) }
    this.leaves = []; let top = 0; let leaf = []; rows.forEach((q, i) => { const l = (q.length * LINE + GAP) * px; if (leaf.length && (breaks.includes(i) || top + l > high + GAP * px)) { this.leaves.push(leaf); leaf = []; top = 0 } leaf.push({ i, rows: q, top }); top += l }); this.leaves.push(leaf)
    this.px = px; this.dense = dense; this.wide = wide; this.high = high; this.at = null; this.leaf = -1; this.turn(0)
  }
  /** нарисовать лист: в красном буква, в зелёном сколько до неё идти по фразе, в синем буква с размытым краем, в прозрачности номер фразы */
  turn (n) {
    if (this.leaf === n) return; this.leaf = n; const { canvas: c, g, px, dense, wide, high, o } = this; const leaf = this.leaves[n]; const bleed = px * 0.35; const W = c.width = Math.ceil((wide + bleed * 2) * dense); const H = c.height = Math.ceil((high + bleed * 2) * dense)
    g.setTransform(dense, 0, 0, dense, bleed * dense, bleed * dense); g.font = `${px}px "${FACE}"`; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; const last = leaf.at(-1); const all = last.top + (last.rows.length * LINE) * px; const drop = o.center ? Math.max(0, (high - all) / 2) : 0
    const order = new Uint8Array(H); const from = new Float32Array(H).fill(0); const len = new Float32Array(H).fill(1); const no = new Uint8Array(H)
    leaf.forEach((q, k) => { const long = q.rows.reduce((s, r) => s + r.at(-1)[1] + r.at(-1)[2], 0); let run = 0; q.rows.forEach((r, j) => { const l = r.at(-1)[1] + r.at(-1)[2]; const x0 = o.center ? (wide - l) / 2 : 0; const base = drop + q.top + (j * LINE + 0.86) * px; for (const [word, x] of r) g.fillText(word, x0 + x, base); const a = k === 0 && j === 0 ? 0 : (base - px * 0.86 + bleed) * dense; const b = (base + px * (LINE - 0.86) + bleed) * dense; for (let y = Math.max(0, Math.floor(a)); y < Math.min(H, Math.ceil(b)); y++) { from[y] = (run - x0 - bleed) / long; len[y] = 1 / (long * dense); no[y] = q.i + 1; order[y] = 1 } run += l }); const end = Math.ceil((drop + q.top + (q.rows.length * LINE + GAP) * px + bleed) * dense); for (let y = 0; y < Math.min(H, end); y++) if (!order[y]) { no[y] = q.i + 1; from[y] = 2; len[y] = 0; order[y] = 1 } })
    const im = g.getImageData(0, 0, W, H).data; const a = new Uint8Array(W * H * 4); const R = Math.max(1, Math.round(px * dense * 0.045)); const blur = new Float32Array(W * H); const tmp = new Float32Array(W * H)
    for (let i = 0; i < W * H; i++) blur[i] = im[i * 4 + 3]
    for (let pass = 0; pass < 2; pass++) for (const [A, B, n1, n2, d1, d2] of [[blur, tmp, H, W, W, 1], [tmp, blur, W, H, 1, W]]) for (let i = 0; i < n1; i++) { let s = 0; for (let j = -R; j <= R; j++) s += A[i * d1 + clamp(j, 0, n2 - 1) * d2]; for (let j = 0; j < n2; j++) { B[i * d1 + j * d2] = s / (R * 2 + 1); s += A[i * d1 + Math.min(j + R + 1, n2 - 1) * d2] - A[i * d1 + Math.max(j - R, 0) * d2] } }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; a[i * 4] = im[i * 4 + 3]; a[i * 4 + 1] = clamp(from[y] + x * len[y]) * 255; a[i * 4 + 2] = blur[i]; a[i * 4 + 3] = no[y] * 16 }
    this.tex?.dispose(); const t = this.tex = new T.DataTexture(a, W, H, T.RGBAFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; PAGE.uWords.value = t
    const [x, y] = o.box; PAGE.uPlace.value.set(x - bleed / innerWidth, 1 - y - (high + bleed) / innerHeight, (wide + bleed * 2) / innerWidth, (high + bleed * 2) / innerHeight); PAGE.uInk.value.y = o.soft; PAGE.uInk.value.w = o.old
  }
  /** n: сколько фраз уже видно, дробное: последняя ещё проступает. k: насколько видно всё вместе */
  show (n, k = 1) { const at = this.leaves.findIndex(q => q.at(-1).i >= Math.ceil(n) - 1); this.turn(at < 0 ? this.leaves.length - 1 : at); PAGE.uInk.value.x = n; PAGE.uInk.value.z = k }
  /** первая ли это фраза нового листа: перед ней прежний лист гаснет */
  fresh (i) { return i > 0 && this.leaves.some(q => q[0].i === i) }
  resize () { if (this.o && PAGE.uInk.value.z > 0) { const { x, z } = PAGE.uInk.value; this.lay(this.o.words, this.o.box, this.o); this.show(x, z) } }
  gone () { PAGE.uInk.value.z = 0; PAGE.uWords.value = null; this.tex?.dispose(); this.tex = null; this.o = null }
}

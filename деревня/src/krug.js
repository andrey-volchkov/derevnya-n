// Кто где стоит и куда идёт на празднике 1898 года. Сам праздник: prazdnik.js, время кадра: horovod.js.
// Хоровод водят по-настоящему: сначала круг, потом вожак размыкает его и уводит всех цепочкой по гребню берега к оврагу. Последний скрывается за краем, на лугу остаётся костёр. Зрители до этого расходятся по домам: видят тучу.
// Всё считается от секунды кадра t, без памяти: можно встать на любую секунду, и все окажутся на местах.
//   const k = new Krug(land, FIRE, crowd)      // crowd: зрители, см. people в prazdnik.js
//   k.time({ open, pace })                     // когда круг размыкается; pace(t): метров в секунду
//   k.place(t, age, out)                       // out: по четыре клетки на человека, см. POSE в prazdnik.js
import { clamp, smooth } from './core.js'

export const N = 32; export const RING = 5.2      // сколько человек в кругу и радиус. Между соседями метр: руки опущены и сцеплены
const STEP = Math.PI * 2 * RING / N; const OUT = Math.PI * 1.2      // где вожак выходит из круга: угол от севера по солнцу
// куда ведёт: ниже брёвен, мимо избы рыбака, по гребню берега и вниз, в овраг. Метры карты
const TRAIL = [[-14.8, -50.9], [-20.5, -49.0], [-27, -47.2], [-34, -45.6], [-41, -44.2], [-47, -43.6], [-52, -44.2], [-56, -45.6], [-60, -47.4]]
const FINE = 0.25; const mix = (a, b, k) => a + (b - a) * k

// плавная линия через точки, разложенная шагом FINE: [x, y]
function trace (list, before) {
  const p = [before, ...list, [2 * list.at(-1)[0] - list.at(-2)[0], 2 * list.at(-1)[1] - list.at(-2)[1]]]; const raw = []
  for (let i = 1; i < p.length - 2; i++) for (let j = 0; j < 40; j++) { const t = j / 40; const q = k => 0.5 * (2 * p[i][k] + (p[i + 1][k] - p[i - 1][k]) * t + (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * t * t + (3 * p[i][k] - p[i - 1][k] - 3 * p[i + 1][k] + p[i + 2][k]) * t * t * t); raw.push([q(0), q(1)]) } raw.push(list.at(-1))
  const out = [raw[0]]; let left = FINE; for (let i = 1; i < raw.length; i++) { let [x, y] = raw[i - 1]; const [u, v] = raw[i]; let d = Math.hypot(u - x, v - y); while (d >= left) { x += (u - x) * left / d; y += (v - y) * left / d; d -= left; left = FINE; out.push([x, y]) } left -= d } return out
}

export class Krug {
  constructor (land, [cx, cy], crowd) {
    this.land = land; this.c = [cx, cy]; const at = a => [cx + RING * Math.sin(a), cy + RING * Math.cos(a)]; this.trail = trace([at(OUT), ...TRAIL], at(OUT - 0.9)); this.long = (this.trail.length - 1) * FINE
    // дорога каждого зрителя: от места через общие точки, чуть в стороне от соседа
    this.crowd = crowd.map((m, i) => { const [x, y] = [cx + m.dx, cy - m.dy]; const side = 0.7 * Math.sin(i * 2.3); const pts = m.way ? [[x, y], ...m.way.map(([u, v]) => [u + side, v + side * 0.6])] : null; return { ...m, x, y, line: pts && trace(pts, [2 * x - pts[1][0], 2 * y - pts[1][1]]) } })
    this.count = N + crowd.length; this.time({ open: 1e9, pace: () => 0.55 })
  }
  time ({ open, pace }) { this.open = open; this.pace = pace; const from = Math.min(open, 400); this.sum = [0]; for (let i = 1; i <= 4000; i++) this.sum.push(this.sum[i - 1] + 0.1 * pace(i * 0.1 - 0.05)); this.zero = this.run(from) }
  run (t) { const k = clamp(t * 10, 0, 3999); const i = Math.floor(k); return mix(this.sum[i], this.sum[i + 1], k - i) }

  // место и сторона, куда идут, на пути длиной s: до нуля круг, дальше тропа
  spot (s, r) {
    const at = s => { if (s >= 0) return this.on(this.trail, s); const a = OUT + s / RING; const q = mix(RING, r, clamp(-s / 1.5, 0, 1)); return [this.c[0] + q * Math.sin(a), this.c[1] + q * Math.cos(a), a + Math.PI / 2] }
    const me = at(s); if (s > -1.3 && s < this.long - 1.3) { const [u, v] = at(s - 1.2); const [p, q] = at(s + 1.2); me[2] = Math.atan2(p - u, q - v) } return me      // поворот у выхода из круга плавный
  }
  on (line, s) { const k = clamp(s / FINE, 0, line.length - 1.001); const i = Math.floor(k); const f = k - i; const [a, b] = [line[i], line[i + 1]]; const p = line[Math.max(0, i - 2)]; const q = line[Math.min(line.length - 1, i + 3)]; return [mix(a[0], b[0], f), mix(a[1], b[1], f), Math.atan2(q[0] - p[0], q[1] - p[1])] }
  height (x, y) { return this.land.height(x, -y) + 0.03 }

  place (t, age, out) {
    const S = this.run(t) - this.zero; const v = this.pace(t); const quick = smooth(0.6, 1.3, v); const loose = smooth(this.open - 0.4, this.open + 0.9, t); const calm = 1 - smooth(this.open - 9, this.open - 3, t)
    // круг изредка сходится к огню, руки поднимаются, и снова расходится
    const b = calm * smooth(0.45, 0.98, 0.5 + 0.5 * Math.sin(t * Math.PI * 2 / 26 - 1.9)); const r = RING - 0.75 * b; const lift = mix(0.84, 1.22, b) + 0.05 * quick; let o = 0
    const set = (x, y, h, turn, beat, lean, dir, tall, H0, stride, H1, soft) => { out[o++] = x; out[o++] = h; out[o++] = -y; out[o++] = turn; out[o++] = beat; out[o++] = lean; out[o++] = dir; out[o++] = tall; out[o++] = H0[0]; out[o++] = H0[1]; out[o++] = H0[2]; out[o++] = stride; out[o++] = H1[0]; out[o++] = H1[1]; out[o++] = H1[2]; out[o++] = soft }
    const hand = s => { const [x, y] = this.spot(s, r - 0.05); return [x, this.height(x, y) + lift + 0.022 * Math.sin(s * 1.7 + age * 1.9), -y] }
    for (let i = 0; i < N; i++) {
      const s = S - i * STEP; const [x, y, dir] = this.spot(s, r + 0.07 * Math.sin(i * 2.4)); const ring = 1 - smooth(-1.2, 2.5, s); const beat = s * 5.4 + 0.45 * Math.sin(i * 1.7); const h = this.height(x, y) + (0.016 + 0.022 * quick) * Math.abs(Math.sin(beat))
      // в кругу лицом к огню и чуть по ходу, в цепочке прямо
      const turn = dir + ring * (Math.PI / 2 - 0.58) + 0.07 * Math.sin(age * 0.7 + i * 2.1); const lean = (0.022 + 0.014 * quick) * Math.sin(beat * 0.5 + i); let H0 = hand(s - STEP / 2); let H1 = hand(s + STEP / 2)
      // руки у крайних свободны: вожак поднимает свою, последний опускает
      const [dx, dy] = [Math.sin(dir), Math.cos(dir)]; if (i === 0 && loose > 0) { const free = [x + dx * 0.42 + dy * 0.20, h + 1.72 + 0.07 * Math.sin(age * 3.1), -(y + dy * 0.42 - dx * 0.20)]; H1 = H1.map((q, k) => mix(q, free[k], loose)) } if (i === N - 1 && loose > 0) { const free = [x - dx * 0.10 - dy * 0.30, h + 0.78, -(y - dy * 0.10 + dx * 0.30)]; H0 = H0.map((q, k) => mix(q, free[k], loose)) }
      set(x, y, h, turn, beat, lean, dir, s < this.long - 0.3 ? 1 : 0, H0, 0.30 + 0.10 * quick, H1, 1)
    }
    const none = [0, 0, 0]; this.crowd.forEach((m, i) => {
      const { line, late = 1e9, v: fast = 1.0, sits, rises } = m; let d = 0; const w = t - late; if (line && w > 0) d = fast * (w < 1.2 ? w * w / 2.4 : w - 0.6); const go = line ? smooth(0, 1.2, w) : 0; const [x, y, dir] = line ? this.on(line, d) : [m.x, m.y, m.az]; const beat = d * 5.0 + i
      let turn = m.az; if (go > 0) { const far = Math.atan2(Math.sin(dir - m.az), Math.cos(dir - m.az)); turn = m.az + far * go }
      // встаёт: сидящая фигура складывается, на её месте поднимается такая же стоящая
      const up = smooth(-1.5, -0.3, w); const tall = line && d >= (line.length - 1) * FINE - 0.3 ? 0 : sits ? (up >= 0.5 ? 0 : 1 - 0.7 * up) : rises ? (up < 0.5 ? 0 : 0.35 + 0.65 * up) : 1
      set(x, y, this.height(x, y) + 0.025 * go * Math.abs(Math.sin(beat)), turn, beat, 0.014 * (1 - go) * Math.sin(age * 1.5 + i * 2) * (m.sway ?? 1) + 0.030 * go * Math.sin(beat), dir, tall, none, 0.30 * go, none, sits ? 0 : 1)
    })
  }
}

// Кто где стоит и что делает на празднике 1898 года. Сам праздник: prazdnik.js, время кадра: horovod.js.
// Хоровод ходит вокруг огня до самого конца и ни на что не оглядывается, только всё медленнее. А зрители один за другим поворачиваются к туче и замирают. Никто никуда не уходит.
// Всё считается от секунды кадра t, без памяти: можно встать на любую секунду, и все окажутся на местах.
//   const k = new Krug(land, FIRE, crowd)      // crowd: зрители, см. around в prazdnik.js
//   k.time(pace)                                // pace(t): как быстро идёт круг, метров в секунду
//   k.place(t, age, out)                       // out: по четыре клетки на человека, см. POSE в prazdnik.js
import { clamp, smooth } from './core.js'

export const N = 32; export const RING = 5.2      // сколько человек в кругу и радиус. Между соседями метр: руки опущены и сцеплены
const STEP = Math.PI * 2 * RING / N; const FAR = [-14, 60]      // куда смотрят, когда увидели тучу: за церковь, метры карты
const mix = (a, b, k) => a + (b - a) * k; const near = a => Math.atan2(Math.sin(a), Math.cos(a))

export class Krug {
  constructor (land, [cx, cy], crowd) {
    this.land = land; this.c = [cx, cy]
    // way: дорога бегом, метры от костра на восток и на юг, как и сам зритель
    this.crowd = crowd.map(m => { const at = ([dx, dy]) => [cx + dx, cy - dy]; const line = m.way ? [[m.dx, m.dy], ...m.way].map(at) : null; const [x, y] = at([m.dx, m.dy]); const long = line ? line.slice(1).reduce((k, q, i) => k + Math.hypot(q[0] - line[i][0], q[1] - line[i][1]), 0) : 0; const [u, v] = line ? line.at(-1) : [x, y]; return { ...m, x, y, line, long, sky: Math.atan2(FAR[0] - u, FAR[1] - v) } })
    this.count = N + crowd.length; this.time(() => 0.55)
  }
  time (pace) { this.pace = pace; this.sum = [0]; for (let i = 1; i <= 4000; i++) this.sum.push(this.sum[i - 1] + 0.1 * pace(i * 0.1 - 0.05)) }
  run (t) { const k = clamp(t * 10, 0, 3999); const i = Math.floor(k); return mix(this.sum[i], this.sum[i + 1], k - i) }

  // место в кругу и сторона, куда идут
  spot (s, r) { const a = s / RING; return [this.c[0] + r * Math.sin(a), this.c[1] + r * Math.cos(a), a + Math.PI / 2] }
  // место на дороге через d метров, повороты скруглены
  on ({ line, long }, d) { const at = d => { d = clamp(d, 0, long); for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l || i === line.length - 1) { const k = clamp(d / l, 0, 1); return [mix(a[0], b[0], k), mix(a[1], b[1], k)] } d -= l } }; const r = Math.min(0.7, d, long - d); const [p, q] = [at(d - r), at(d + r)]; const [u, v] = [at(d - Math.max(r, 0.05)), at(d + Math.max(r, 0.05))]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(v[0] - u[0], v[1] - u[1])] }
  height (x, y) { return this.land.height(x, -y) + 0.03 }

  place (t, age, out) {
    const S = this.run(t); const v = this.pace(t); const quick = smooth(0.25, 0.6, v)
    // круг изредка сходится к огню, руки поднимаются, и снова расходится. К концу всё реже видно
    const b = (0.25 + 0.75 * quick) * smooth(0.45, 0.98, 0.5 + 0.5 * Math.sin(S * 0.42 - 1.9)); const r = RING - 0.75 * b; const lift = mix(0.84, 1.22, b); let o = 0
    const set = (x, y, h, turn, beat, lean, dir, tall, H0, stride, H1, soft) => { out[o++] = x; out[o++] = h; out[o++] = -y; out[o++] = turn; out[o++] = beat; out[o++] = lean; out[o++] = dir; out[o++] = tall; out[o++] = H0[0]; out[o++] = H0[1]; out[o++] = H0[2]; out[o++] = stride; out[o++] = H1[0]; out[o++] = H1[1]; out[o++] = H1[2]; out[o++] = soft }
    const hand = s => { const [x, y] = this.spot(s, r - 0.05); return [x, this.height(x, y) + lift + 0.022 * Math.sin(s * 1.7 + S * 3.1), -y] }
    for (let i = 0; i < N; i++) {
      const s = S - i * STEP; const [x, y, dir] = this.spot(s, r + 0.07 * Math.sin(i * 2.4)); const beat = s * 5.4 + 0.45 * Math.sin(i * 1.7); const h = this.height(x, y) + (0.010 + 0.010 * quick) * Math.abs(Math.sin(beat))
      // лицом к огню и чуть по ходу
      const turn = dir + Math.PI / 2 - 0.58 + 0.07 * Math.sin(S * 1.2 + i * 2.1); const lean = 0.022 * Math.sin(beat * 0.5 + i)
      set(x, y, h, turn, beat, lean, dir, 1, hand(s - STEP / 2), 0.24 + 0.06 * quick, hand(s + STEP / 2), 1)
    }
    const none = [0, 0, 0]; this.crowd.forEach((m, i) => {
      const { line, long, late = 1e9, v: fast = 1.8, look = 1e9, up = 1e9, sits, rises } = m; let d = 0; let go = 0
      if (line && t > late) { const w = t - late; const end = long / fast + 0.6; d = Math.min(long, fast * (w < 1.2 ? w * w / 2.4 : w - 0.6)); const left = (long - d) / fast; if (left < 0.6) d = long - fast * 0.6 * Math.exp(-(w - end + 0.6) / 0.6); go = smooth(0, 0.8, w) * smooth(0.02, 0.45, (long - d) / fast) }
      let [x, y, dir] = d > 0 ? this.on(m, d) : [m.x, m.y, m.az]; const beat = d * 5.0 + i; const turned = d > 0 ? smooth(0, 0.7, t - late) : 0
      // повернулся к туче и больше не шевелится
      const k = smooth(0, 2.2 + 0.9 * Math.sin(i * 1.9), t - look); let turn = m.az + near(dir - m.az) * turned; turn += near(m.sky + 0.10 * Math.sin(i * 2.7) - turn) * k; const alive = 1 - 0.85 * k
      // встаёт: сидящая фигура складывается, на её месте поднимается такая же стоящая
      const rise = smooth(-1.5, -0.3, t - up); const tall = sits ? (rise >= 0.5 ? 0 : 1 - 0.7 * rise) : rises ? (rise < 0.5 ? 0 : 0.35 + 0.65 * rise) : 1; if (rises) { const e = 0.55 * smooth(0.4, 1, rise); x += e * Math.sin(m.az); y += e * Math.cos(m.az) }      // и делает полшага от бревна
      set(x, y, this.height(x, y) + 0.03 * go * Math.abs(Math.sin(beat)), turn, beat, 0.014 * (1 - go) * alive * Math.sin(age * 1.5 + i * 2) + 0.030 * go * Math.sin(beat), dir, tall, none, 0.34 * go, none, sits ? 0 : 1)
    })
  }
}

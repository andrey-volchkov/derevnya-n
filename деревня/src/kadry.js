// Кадры года: вместо свободного полёта шесть готовых картин, как планы в кино. Камера в каждом медленно плывёт (camera.js), а друг в друга они переходят наплывом: прежняя картина тает, под ней уже идёт новая.
// Пять мест одни и те же во все годы, поэтому видно, как меняется одна и та же деревня; шестое, svoy, у каждого года своё. Где камера стоит в каждом году: points в years.js.
//   app.kadry.go('holm')      // показать кадр. go('holm', true): сразу, без наплыва
//   app.kadry.step(1)         // следующий кадр, step(-1): прежний
import { POINTS } from './camera.js'
import { clamp } from './core.js'
import { look } from './years.js'

const ROW = ['prud', 'dvor', 'svoy', 'holm', 'usadba', 'verh']; const MELT = 1.5; const WAIT = 3      // порядок показа; сколько секунд тает прежняя картина; сколько кадров новая набирается сил, пока её не видно

export class Kadry {
  constructor (app) { this.app = app; this.key = null; this.film = document.createElement('canvas'); this.film.id = 'was'; this.film.hidden = true; document.querySelector('#view').after(this.film); this.t = 0; this.left = 0 }
  /** кадры этого года по порядку: [ключ, название] */
  get list () { const own = look(this.app.year).points || {}; return ROW.filter(k => k !== 'svoy' || own.svoy).map(k => [k, own[k]?.name || POINTS[k].name]) }
  /** прежняя картина остаётся поверх новой и тает. Зовут сразу после app.draw: холст ещё не стёрт */
  keep () { const { film, app } = this; const c = app.renderer.domElement; film.width = c.width; film.height = c.height; film.getContext('2d').drawImage(c, 0, 0); film.hidden = false; film.style.opacity = 1; film.style.scale = 1; this.t = 0; this.left = WAIT }
  go (key, now = false) {
    const { app } = this; if (key === this.key && app.rig.base && !app.rig.glide) return; this.key = key; this.mark?.(key); if (now || app.calm) { app.rig.jump(key); app.lens(app.wide); return }
    app.draw(); this.keep(); app.rig.jump(key); app.lens(app.wide)
  }
  step (by) { const l = this.list.map(q => q[0]); const i = l.indexOf(this.key); this.go(l[i < 0 ? by > 0 ? 0 : l.length - 1 : (i + by + l.length) % l.length]) }
  /** камера ушла с кадра сама: вопрос, ответ, фильм */
  leave () { if (this.key === null) return; this.key = null; this.mark?.(null) }
  move (dt) {
    if (this.film.hidden) return; if (this.left > 0) { this.left--; return } this.t += Math.min(dt, 0.06); const k = clamp(this.t / MELT); const e = k * k * (3 - 2 * k)
    this.film.style.opacity = (1 - e).toFixed(3); this.film.style.scale = (1 + 0.012 * k).toFixed(4); if (k === 1) { this.film.hidden = true; this.film.width = this.film.height = 1 }
  }
}

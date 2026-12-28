// Кадры года: вместо свободного полёта шесть готовых картин, как планы в кино. Камера в каждом медленно плывёт (camera.js), а друг в друга они переходят наплывом: прежняя картина тает, под ней уже идёт новая.
// Пять мест одни и те же во все годы, поэтому видно, как меняется одна и та же деревня; шестое, svoy, у каждого года своё. Где камера стоит в каждом году: points в years.js.
//   app.kadry.go('holm')      // показать кадр. go('holm', true): сразу, без наплыва
//   app.kadry.step(1)         // следующий кадр, step(-1): прежний
// Прохожих, чья дорога идёт у самой камеры, в этом кадре нет (m.off): вблизи они выглядят криво. Меняются они в тот миг, когда меняется кадр, поэтому этого не видно.
import { Vector3 } from 'three'
import { POINTS } from './camera.js'
import { clamp } from './core.js'
import { look } from './years.js'

const ROW = ['prud', 'dvor', 'svoy', 'holm', 'usadba', 'verh']; const NEAR = 15; const STILL = 14; const BEAST = 13; const RUN = 26; const ASIDE = 0.95; const MELT = 1.5; const WAIT = 3      // порядок показа; ближе скольких метров не бывает прохожих и тех, кто стоит на месте, скотины; и насколько вбок от взгляда это считается (радианы); сколько секунд тает прежняя картина; сколько кадров новая набирается сил, пока её не видно

export class Kadry {
  constructor (app) { this.app = app; this.key = null; this.film = document.createElement('canvas'); this.film.id = 'was'; this.film.hidden = true; document.querySelector('#view').after(this.film); this.t = 0; this.left = 0; this.away = []; this.spare = new Vector3() }
  /** кадры этого года по порядку: [ключ, название] */
  get list () { const own = look(this.app.year).points || {}; return ROW.filter(k => k !== 'svoy' || own.svoy).map(k => [k, own[k]?.name || POINTS[k].name]) }
  /** прежняя картина остаётся поверх новой и тает. Зовут сразу после app.draw: холст ещё не стёрт. melt: за сколько секунд; grow: насколько при этом растёт */
  keep (melt = MELT, grow = 0.012) { const { film, app } = this; const c = app.renderer.domElement; film.width = c.width; film.height = c.height; film.getContext('2d').drawImage(c, 0, 0); film.hidden = false; film.style.opacity = 1; film.style.scale = 1; this.t = 0; this.left = WAIT; this.melt = melt; this.grow = grow }
  go (key, now = false) {
    const { app } = this; if (key === this.key && app.rig.base && !app.rig.glide) return; this.key = key; this.mark?.(key); if (now || app.calm) { app.rig.jump(key); app.lens(app.wide); this.clear(); return }
    app.draw(); this.keep(); app.rig.jump(key); app.lens(app.wide); this.clear()
  }
  step (by) { const l = this.list.map(q => q[0]); const i = l.indexOf(this.key); this.go(l[i < 0 ? by > 0 ? 0 : l.length - 1 : (i + by + l.length) % l.length]) }
  /** кого из прохожих в этом кадре не видно вовсе: тех, кто хоть раз за свой путь подходит к камере спереди */
  clear () {
    const { rig, folk, view } = this.app; for (const m of this.away.splice(0)) m.off = false; if (!rig.base) return; const { p, t } = rig.base; const az = Math.atan2(t.x - p.x, t.z - p.z); const q = this.spare
    const close = (v, near = NEAR) => { const x = v.x - p.x; const z = v.z - p.z; const a = Math.atan2(x, z) - az; return Math.hypot(x, z) < near && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < ASIDE }
    // корова или овца вплотную, да ещё обрезанная краем картины, выглядит грубо: пусть пасётся там, где мы не стоим
    for (const b of view.zoo?.list || []) if (/^(cow|sheep|horse)/.test(b.kind) && !b.off && close(b.s, BEAST)) { b.off = true; this.away.push(b) }
    // бег от гуся хорош издали
    const run = view.zoo?.chase; if (run) run.near = run.way.at(0, q) && Array.from({ length: 20 }, (_, i) => run.way.at(i / 19 * run.way.long, q)).some(v => close(v, RUN))
    if (folk) for (const m of folk.men) { if (m.tale || m.led || m.ride || m.party) continue; if (!m.way) { folk.where(m, 0); if (close(m.at, STILL)) { m.off = true; this.away.push(m) } continue } for (let d = 0; d < m.way.long; d += 0.8) if (close(m.way.at(d, q))) { m.off = true; this.away.push(m); break } }
  }
  /** камера ушла с кадра сама: вопрос, ответ, фильм */
  leave () { if (this.key === null) return; this.key = null; this.mark?.(null) }
  move (dt) {
    // камеру увели к вопросу или в фильм: спрятанные возвращаются по одному, когда на них не смотрят
    if (this.key === null && this.away.length) { const c = this.app.camera; this.away = this.away.filter(m => { const q = this.spare.copy(m.at || m.s); const far = q.distanceTo(c.position); q.project(c); if (far < 40 && q.z < 1 && Math.abs(q.x) < 1.15 && Math.abs(q.y) < 1.3) return true; m.off = false; return false }) }
    if (this.film.hidden) return; if (this.left > 0) { this.left--; return } this.t += Math.min(dt, 0.06); const k = clamp(this.t / this.melt); const e = k * k * (3 - 2 * k)
    this.film.style.opacity = (1 - e).toFixed(3); this.film.style.scale = (1 + this.grow * k).toFixed(4); if (k === 1) { this.film.hidden = true; this.film.width = this.film.height = 1 }
  }
}

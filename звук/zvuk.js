// Звук деревни. Без библиотек и без сборки: один файл, список звуков года (1898.json) и папка sounds.
//
//   import { Zvuk } from './zvuk.js'
//   const zvuk = new Zvuk('zvuk/')              // папка, где лежат 1898.json и sounds
//   button.onclick = () => zvuk.start(1898)     // браузер пускает звук только после нажатия
//   zvuk.hear(x, y, h, az)                      // каждый кадр: где камера и куда смотрит
//
// x на восток, y на север (как на карте «Деревни»), h высота над землёй, az куда смотрим, градусы от севера по часовой.
// Всё остальное модуль считает сам: что слышно с этого места, насколько громко, глухо и с какой стороны.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)); const soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
const all = s => s.kind === 'vezde'
const mine = (s, act) => !s.scene || (Array.isArray(s.scene) ? s.scene.includes(act) : s.scene === act) // scene у звука: одна сцена или список сцен
const STEP = 100; const AHEAD = 0.6 // мс между пересчётами; на сколько секунд вперёд ставим звук в очередь

export class Zvuk {
  constructor (base = './', { context = null, random = Math.random, places = {} } = {}) {
    this.places = places; // места поверх списка года: { chitaet: [[x, y]] }
    this.base = base; this.ctx = context; this.rnd = random; this.list = []; this.at = { x: 0, y: 0, h: 2, az: 0 }; this.volume = 1; this.off = new Set(); this.on = false; this.lost = []; this.act = null; this.solo = false; this.beds = {}
    this.sleep = () => { if (this.on) document.hidden ? this.ctx.suspend() : this.ctx.resume() }
  }

  between (a, b) { return a + (b - a) * this.rnd() }

  async start (god, progress = () => {}) {
    if (this.ready) { this.on = true; this.ctx.resume(); this.fade(this.volume, 0.6); return this.ready }
    this.ctx ||= new AudioContext({ latencyHint: 'playback' }); this.ctx.resume?.(); this.on = true
    return (this.ready = this.build(god, progress))
  }

  async build (god, progress) {
    const c = this.ctx; const data = await (await fetch(`${this.base}${god}.json`)).json()
    this.out = new GainNode(c, { gain: 0 }); this.dry = new GainNode(c); this.far = new GainNode(c); this.page = new GainNode(c); if (this.solo) this.dry.gain.value = this.far.gain.value = 0 // page мимо dry: фон и реплики страницы слышны, когда деревня умолкла
     const echo = new ConvolverNode(c, { buffer: this.echo(), disableNormalization: true })
    const guard = new DynamicsCompressorNode(c, { threshold: -9, ratio: 10, knee: 8, attack: 0.004, release: 0.25 }) // чтобы совпавшие удары не хрипели
    this.hush = new GainNode(c); this.dry.connect(this.hush); this.far.connect(echo).connect(this.hush); this.hush.connect(this.out); this.page.connect(this.out); this.out.connect(guard).connect(c.destination)
    for (const s of data.sounds) { if (this.places[s.id]) s.at = this.places[s.id]; if (s.kind !== 'fon' && s.kind !== 'vezde' && !(s.path || s.at)?.length) continue // места ещё нет, значит, молчит
      const run = { n: 0, t: 0, quiet: s.first || 0 }; for (let i = 0; i < (s.path ? s.count || 1 : s.kind === 'wave' ? s.at.length : 1); i++) this.list.push(this.channel(s, i, run)) }
    const names = [...new Set(data.sounds.flatMap(s => s.files))]; const got = {}; let n = 0
    // сперва ровный фон, он в списке первым, потом голоса; если файл не пришёл, остальное звучит без него
    const one = async () => { for (let f; (f = names.shift());) { try { got[f] = await c.decodeAudioData(await (await fetch(`${this.base}sounds/${f}.mp3`)).arrayBuffer()) } catch { this.lost.push(f) } n++; progress(n / (n + names.length)); for (const s of this.list) if (!s.buf && s.files.every(k => got[k] || this.lost.includes(k))) s.buf = s.files.map(k => got[k]).filter(Boolean) } }
    if (!c.startRendering) { this.fade(this.volume, 1.5); this.timer = setInterval(() => this.tick(), STEP); document.addEventListener('visibilitychange', this.sleep) }
    await Promise.all([one(), one(), one(), one()]); return this
  }

  channel (s, i, run) {
    const c = this.ctx; const p = { ...s, i, mute: new GainNode(c, { gain: this.off.has(s.name) ? 0 : 1 }), gain: new GainNode(c, { gain: 0 }), next: 0, ends: 0, last: -1, spot: null, level: 0, left: 0 }
    if (s.kind === 'fon' || s.kind === 'vezde') { if (s.kind === 'vezde') p.gain.gain.value = mine(s, this.act) ? s.gainTo : 0; p.mute.connect(p.gain).connect(s.page ? this.page : this.dry); return p }
    p.lp = new BiquadFilterNode(c, { type: 'lowpass', frequency: 12000, Q: 0.4 }); p.pan = new StereoPannerNode(c); p.send = new GainNode(c, { gain: 0 }); p.mute.connect(p.lp).connect(p.pan).connect(p.gain).connect(s.kind === 'rasskaz' ? this.page : this.dry); p.lp.connect(p.send).connect(this.far)
    if (s.path) { p.len = [0]; for (let k = 1; k < s.path.length; k++) p.len.push(p.len[k - 1] + Math.hypot(s.path[k][0] - s.path[k - 1][0], s.path[k][1] - s.path[k - 1][1])); p.way = (s.from || 0) + i * p.len.at(-1) / (s.count || 1) }
    if (s.kind === 'wave') { p.spot = s.at[i]; p.run = run; p.done = 0; p.delay = Math.hypot(p.spot[0] - s.at[0][0], p.spot[1] - s.at[0][1]) / s.speed + this.rnd() * 0.8; p.rate = 0.87 + (i * 0.37 % 1) * 0.26 }
    return p
  }

  // короткий отзвук открытого места: пара откликов от стен и склона и рассеянный хвост
  echo () { const c = this.ctx; const n = Math.floor(c.sampleRate * 1.5); const b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; y += (this.rnd() * 2 - 1 - y) * 0.35; d[i] = y * Math.exp(-t * 5.5) * 0.011 * soft(t / 0.05) } for (const [t, g] of [[0.11 + k * 0.013, 0.16], [0.19 - k * 0.017, 0.12], [0.34 + k * 0.021, 0.07], [0.52, 0.035]]) d[Math.floor(t * c.sampleRate)] += g } return b }

  // ---------------------------------------------------------------- что слышно с этого места
  hear (x, y, h = 2, az = 0) { const a = this.at; a.x = x; a.y = y; a.h = h; a.az = az }

  // слушаем чуть впереди камеры: то, на что смотрим, слышно лучше того, что за спиной
  ear () { const { x, y, h, az } = this.at; const r = az * Math.PI / 180; const k = 9; return [x + Math.sin(r) * k, y + Math.cos(r) * k, h, r] }

  force (s, [x, y, z = 0], e) { const d = Math.hypot(x - e[0], y - e[1], Math.max(0, e[2] - z)); return [s.ref / Math.max(s.ref, d) * (1 - soft((d / s.far - 0.6) / 0.4)), d] }

  // место на пути: воз идёт по дороге и уходит, следующий появляется с другого конца
  onPath (s, now) { const L = s.len.at(-1); const lap = L + (s.gap || 0) * s.speed; let w = (s.way + now * s.speed) % lap; if (w > L) return null; if (s.back) w = L - w; let k = 1; while (s.len[k] < w) k++; const t = (w - s.len[k - 1]) / (s.len[k] - s.len[k - 1]); const a = s.path[k - 1]; const b = s.path[k]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }

  tick () {
    const c = this.ctx; const now = c.currentTime; const e = this.ear()
    for (const s of this.list) {
      if (!s.buf?.length || s.kind === 'vezde') continue // vezde звучит только через once, громкость ему меняет scene()
      if (!mine(s, this.act)) { s.level = s.reach = 0; s.went = false; if (s.kind === 'fon' && s.next > now + AHEAD) s.next = 0; s.gain.gain.setTargetAtTime(0, now, 0.8); continue }
      if (s.kind === 'fon') { let v = s.base; for (const [x, y, r, k] of s.spots || []) v += k * (1 - soft(Math.hypot(x - e[0], y - e[1]) / r)); v = Math.max(0, v + (s.up || 0) * soft(e[2] / 60)); s.level = v * s.gainTo * this.share(s, now); s.gain.gain.setTargetAtTime(s.level, now, 0.35); this.loop(s, now); continue }
      let where = s.kind === 'rasskaz' ? s.at[0] : s.spot
      if (s.path) where = s.here = this.onPath(s, now); else if (s.kind === 'loop') { let best = -1; for (const p of s.at) { const f = this.force(s, p, e)[0]; if (f > best) { best = f; where = p } } }
      if (s.kind === 'event') { s.reach = Math.max(...s.at.map(p => this.force(s, p, e)[0])) * s.gainTo; if (now >= s.next && now >= s.ends) where = this.event(s, now, e) || where }
      if (s.kind === 'wave') { s.reach = this.force(s, where, e)[0] * s.gainTo; this.wave(s, now) }
      if (!where) { s.level = 0; s.gain.gain.setTargetAtTime(0, now, 0.3); continue }
      const [f, d] = this.force(s, where, e); s.level = f * s.gainTo * this.lull(s, now); if (s.kind === 'rasskaz') this.tale(s, now, f); const a = Math.atan2(where[0] - e[0], where[1] - e[1]) - e[3]; const back = Math.cos(a) < 0 ? 1 + 0.5 * Math.cos(a) : 1
      // ближний мягкий переход между точками одного звука, чтобы не щёлкало, когда ближайшей становится другая
      const T = s.jump ? 0.01 : 0.14; s.jump = false; s.gain.gain.setTargetAtTime(s.level, now, T); s.send.gain.setTargetAtTime(s.level * clamp(d / 130, 0.04, 1) * 0.8, now, T); s.pan.pan.setTargetAtTime(clamp(Math.sin(a) * Math.min(1, d / 9) * 0.8, -1, 1), now, T); s.lp.frequency.setTargetAtTime(clamp(17000 / (1 + d / 42) * back, 500, 17000), now, T)
      if (!['event', 'wave', 'rasskaz'].includes(s.kind)) this.loop(s, now)
    }
    this.onTick && this.onTick()
  }

  play (s, buf, t, rate, off = 0, fade = 0) {
    const c = this.ctx; const src = new AudioBufferSourceNode(c, { buffer: buf, playbackRate: rate }); const len = (buf.duration - off) / rate; let end = src
    if (fade) { const g = new GainNode(c, { gain: 0 }); g.gain.setValueCurveAtTime(UP, t, fade); g.gain.setValueCurveAtTime(DOWN, t + len - fade - 0.005, fade); src.connect(g); end = g }
    end.connect(s.mute); src.onended = () => end.disconnect(); src.start(t, off); return len
  }

  // ровный звук: кусок за куском внахлёст, поэтому стыка не слышно; неслышное не играем
  loop (s, now) {
    if (s.level < 0.002) return; if (s.next < now) s.next = now + 0.02; if (s.next > now + AHEAD) return
    const b = s.buf[Math.floor(this.rnd() * s.buf.length)]; const fade = Math.min(1.6, b.duration * 0.12); const off = s.went || s.whole ? 0 : this.between(0, b.duration * 0.5); s.went = true
    s.next += this.play(s, b, s.next, this.between(0.985, 1.015), off, fade) - fade
  }

  // отдельный голос: выбираем, кто подаст его на этот раз, ближним чаще
  event (s, now, e) {
    if (!s.went) { s.went = true; s.next = now + (s.first ?? this.between(0.5, s.wait[0])); return null }
    const w = s.at.map(p => Math.sqrt(this.force(s, p, e)[0])); const sum = w.reduce((a, b) => a + b, 0); if (s.reach < 0.004) { s.next = now + 2; return null }
    let r = this.rnd() * sum; let k = 0; while (k < w.length - 1 && (r -= w[k]) > 0) k++
    if (s.series && s.left <= 0) s.left = Math.round(this.between(...s.series.n))
    let i = Math.floor(this.rnd() * s.buf.length); if (s.buf.length > 1 && i === s.last) i = (i + 1) % s.buf.length; if (s.series?.end) i = s.left === 1 ? s.buf.length - 1 : 0; s.last = i; const len = this.play(s, s.buf[i], now + 0.05, this.between(1 - (s.vary ?? 0.05), 1 + (s.vary ?? 0.05)))
    // series: благовест, несколько одиночных ударов, потом долгая тишина; удары находят один на другой. end: последним идёт не удар, а последний файл, трезвон
    if (s.series) { s.left--; s.next = now + (s.left ? s.series.gap * this.between(0.97, 1.03) : this.between(...s.wait)); s.ends = 0; s.busy = now + len } else { s.ends = s.busy = now + len; s.next = s.ends + this.between(...s.wait) }
    if (s.spot !== s.at[k]) s.jump = true; return (s.spot = s.at[k])
  }

  // волна: голос подаёт первый двор, и дальше катится по остальным. after: кто её поднимает, проезжая мимо первого двора ближе чем на near метров
  wave (s, now) {
    const r = s.run; if (s.i === 0 && now >= r.quiet) { const p = s.after && this.list.find(q => q.id === s.after)?.here; if (!s.after || (p && Math.hypot(p[0] - s.spot[0], p[1] - s.spot[1]) < s.near)) { r.n++; r.t = now; r.quiet = now + this.between(...s.wait) } }
    if (r.n > s.done && now >= r.t + s.delay) { s.done = r.n; if (s.reach > 0.004) s.busy = now + this.play(s, s.buf[s.i % s.buf.length], now + 0.05, s.rate) }
  }

  // рассказ: кто-то говорит связно. Начинает сначала, когда к нему подошли, договаривает, молчит pause секунд и начинает снова. Отошли дольше чем на leave секунд, в следующий раз опять сначала.
  // Пока слушаем вблизи, остальная деревня чуть тише: до доли hush. На живых страницах и в начале молчит
  tale (s, now, f) {
    if (this.solo) f = s.level = 0; const near = f > 0.06; if (near) s.seen = now
    if (near && !s.src && now >= s.next) { const g = new GainNode(this.ctx); const src = s.src = new AudioBufferSourceNode(this.ctx, { buffer: s.buf[0] }); s.voice = g; src.connect(g).connect(s.mute); s.busy = now + s.buf[0].duration; src.start(now + 0.05); src.onended = () => { g.disconnect(); if (s.src === src) { s.src = null; s.next = this.ctx.currentTime + (s.pause ?? 15) } } }
    if (s.src && now - s.seen > (s.leave ?? 8)) { s.voice.gain.setTargetAtTime(0, now, 0.2); s.src.stop(now + 1); s.src = null; s.busy = now; s.next = now + 1.5 }
    this.hush.gain.setTargetAtTime(s.src ? 1 - (1 - (s.hush ?? 0.5)) * soft(f / 0.5) : 1, now, 0.6)
  }

  // ---------------------------------------------------------------- управление
  // звуки с полем scene молчат, пока их не позовут: scene('kolodec'), потом scene(null). Стихают плавно.
  // solo: страница одна, вся деревня умолкает, чтобы ночью не пел петух. scene(null, { sec: 10 }) возвращает деревню за 10 секунд
  scene (name, { solo = false, sec = solo ? 1.2 : 4 } = {}) {
    this.act = name; this.beds = {}; if (!this.dry) { this.solo = solo; return }
    const t = this.ctx.currentTime; for (const s of this.list) if (s.kind === 'vezde' && s.scene) s.gain.gain.setTargetAtTime(mine(s, name) ? s.gainTo : 0, t, mine(s, name) ? 0.02 : 0.5)
    if (solo !== this.solo) { this.solo = solo; for (const n of [this.dry, this.far]) this.ramp(n.gain, solo ? 0 : 1, sec) }
  }

  // вся деревня глохнет, как под водой: hz, выше чего ничего не слышно; 18000 это обычный звук. Фильтр появляется с первым вызовом, страницы (page) он не трогает
  muffle (hz) { if (!this.hush || (!this.deep && hz > 17000)) return; const c = this.ctx; if (!this.deep) { this.deep = new BiquadFilterNode(c, { type: 'lowpass', frequency: 18000, Q: 0.3 }); this.hush.disconnect(this.out); this.hush.connect(this.deep).connect(this.out) } if (hz !== this.deepAt) { this.deepAt = hz; this.deep.frequency.setTargetAtTime(hz, c.currentTime, 0.15) } }

  // фон страницы до доли k за sec секунд: bed(0.2, 4) это тишина перед последней фразой. Третьим можно назвать один звук: bed(0, 12, 'v-kostry'). Новая сцена возвращает всё как было
  bed (k, sec = 3, id = '') { const t = this.ctx?.currentTime || 0; const was = this.beds[id]; this.beds[id] = { from: was ? this.along(was, t) : 1, to: k, t, sec } }
  along (b, t) { return b.from + (b.to - b.from) * soft((t - b.t) / Math.max(0.01, b.sec)) }
  // tishe у записи, [доля, за сколько секунд, до какой секунды, возврат, доля ветра, без неё 1]: пока она звучит, деревня вокруг смолкает, остаётся ветер. Так после гудка в 1873 году
  // bez у звука: сцена, в которой его нет. Возы 1837 года молчат, пока в фильме дорога пуста
  lull (s, t) { if (s.bez && s.bez === this.act) return 0; const q = this.quiet; if (!q || s.scene) return 1; const [all, down, hold, up, wind = 1] = q.tishe; const k = s.id === 'veter' ? wind : all; const x = t - q.t; return 1 - (1 - k) * soft(x / down) * (1 - soft((x - hold) / up)) }
  share (s, t) { let k = this.lull(s, t); if (s.scene) for (const id of ['', s.id]) if (this.beds[id]) k *= this.along(this.beds[id], t); return k }

  // один раз и сейчас. У звука с местом второе число это место [x, y], у звука kind: 'vezde' номер записи с единицы: once('pushka', 2); без него берётся любая
  once (id, what) {
    const s = this.list.find(q => q.id === id); if (!this.on || !s?.buf?.length || (all(s) && !mine(s, this.act))) return false; const t = this.ctx.currentTime; const any = all(s)
    if (!any) { s.spot = what || s.spot || s.at[0]; s.jump = true; s.went = true } if (s.tishe) this.quiet = { t, tishe: s.tishe }
    let i = any && what ? Math.min(s.buf.length, what) - 1 : Math.floor(this.rnd() * s.buf.length); if (!(any && what) && s.buf.length > 1 && i === s.last) i = (i + 1) % s.buf.length; s.last = i
    s.busy = t + this.play(s, s.buf[i], t + 0.03, this.between(1 - (s.vary ?? 0.06), 1 + (s.vary ?? 0.06))); return true
  }

  // перо по бумаге, пока проступает фраза: pero(true), когда она дописана, pero(false). Каждый раз с нового места записи
  pero (on) {
    const c = this.ctx; if (this.pen) { const { src, gain } = this.pen; const t = c.currentTime; this.pen = null; gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, 0.05); src.stop(t + 0.4) }
    const s = on && this.on && this.list.find(q => q.id === 'pero'); if (!s?.buf?.length) return false
    const b = s.buf[0]; const src = new AudioBufferSourceNode(c, { buffer: b, loop: true, playbackRate: this.between(0.96, 1.04) }); const gain = new GainNode(c, { gain: 0 }); gain.gain.setTargetAtTime(1, c.currentTime, 0.05)
    src.connect(gain).connect(s.mute); src.onended = () => gain.disconnect(); src.start(0, this.between(0, b.duration)); this.pen = { src, gain }; return true
  }

  // смена года на том же AudioContext: этот год стихает за sec секунд и освобождается, контекст остаётся жить для нового
  leave (sec = 4) {
    this.on = false; if (!this.out) return Promise.resolve(); if (this.pen) this.pero(false); this.fade(0, sec); document.removeEventListener('visibilitychange', this.sleep)
    return new Promise(resolve => setTimeout(() => { clearInterval(this.timer); this.out.disconnect(); for (const s of this.list) { s.mute.disconnect(); s.gain.disconnect() } this.list = []; resolve() }, sec * 1000 + 100))
  }

  ramp (g, v, sec) { const t = this.ctx.currentTime; const a = g.value; g.cancelScheduledValues(t); g.setValueAtTime(a, t); g.linearRampToValueAtTime(v, t + sec) }
  fade (v, sec = 0.3) { this.ramp(this.out.gain, v, sec) }
  setVolume (v) { this.volume = v; if (this.on && this.out) this.fade(v, 0.1) }
  stop () { if (!this.on) return; this.on = false; this.fade(0, 0.5); setTimeout(() => { if (!this.on) this.ctx.suspend() }, 600) }
  mute (name, yes) { yes ? this.off.add(name) : this.off.delete(name); for (const s of this.list) if (s.name === name) s.mute.gain.setTargetAtTime(yes ? 0 : 1, this.ctx.currentTime, 0.08) }

  // для страницы: что отсюда слышно и что звучит в эту секунду
  now () { const t = this.ctx.currentTime; const m = new Map(); for (const s of this.list) { const single = s.kind === 'event' || s.kind === 'wave' || s.kind === 'vezde'; const near = single ? s.reach || 0 : s.level; const live = single ? t < (s.busy || 0) : near > 0.02; const q = m.get(s.name) || { near: 0, live: false }; m.set(s.name, { near: Math.max(q.near, near), live: q.live || live }) } return m }
}
const CURVE = 32; const UP = Float32Array.from({ length: CURVE }, (_, i) => Math.sin(i / (CURVE - 1) * Math.PI / 2)); const DOWN = UP.slice().reverse()

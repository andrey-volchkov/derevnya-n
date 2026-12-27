// Музыка между годами: у каждой пары лет свой кусок одной записи. Сами записи на сайте и в репозитории не лежат.
// Их выбирает зритель кнопкой «Моя музыка», хранит их только его браузер (IndexedDB) и никуда не отправляет. Записи нет: переход идёт без музыки.
//   const m = new Muzyka(); await m.open()
//   await m.add(files)                         // { took: ['1800-1812'], unknown: ['имя.mp3'] }
//   m.play('1800-1812', ctx, 1)                // в начале перехода; ctx общий со звуком деревни, 1 это громкость
//   m.down()                                   // камера пошла вниз: музыка отступает, под ней проступают звуки года
//   m.out(5)                                   // зритель в деревне: стихла за 5 секунд
//   m.show('1800-1812', ctx, 1)                // послушать кусок отдельно от перехода

// from, to: секунды записи. gain: во сколько раз громче. in: за сколько секунд нарастает. down: до какой доли стихает на спуске и за сколько секунд
// far: 0 рядом, 1 издалека (без верха, с отзвуком). words: по каким словам в имени файла узнаём запись, long: её длина. ride: громкость и даль меняются по ходу песни, [секунда записи, громкость, far], тогда gain, in и down не нужны. wait: столько секунд перехода проходит до первого слова, from стоит на столько же раньше. mark: пауза между строками, на неё переход ставит свой звук. tail: за сколько секунд стихает в конце куска, обычно 2.5
// Совпали имя и длина: точно она, лишний файл с похожим именем её не затрёт. Имя другое: узнаём по длине до долей секунды
export const PIECES = {
  '1800-1812': { name: 'Бортнянский, «Херувимская песнь № 7»', from: 9.8, to: 35.6, gain: 1.3, in: 0.4, down: [0.4, 5], far: 0, words: ['херувимск', 'бортнянск'], long: 283.8 },
  '1812-1837': { name: '«Не шуми ты, мати зелёная дубравушка»', from: 4, to: 40.8, gain: 0.6, in: 2, down: [0.6, 5], far: 0.55, words: ['дубрав', 'не шуми'], long: 166.6 },
  '1837-1861': { name: 'Лирический романс', from: 9.3, to: 49, gain: 0.8, in: 1.2, down: [0.7, 6], far: 0, words: ['романс'], long: 210.8 },
  // едет издалека вместе с бричкой, на гудке выходит вперёд и держится над поездом, поёт под годом в небе и кончает строку сама, когда камера уже в деревне: минута целиком
  '1861-1873': { name: '«Рассказ ямщика»', from: 40.3, wait: 3.2, mark: 65.5, to: 104.3, tail: 0.5, far: 0.7, ride: [[43.4, 0, 0.7], [43.7, 0.4, 0.7], [65.3, 0.4, 0.7], [66.6, 0.62, 0.35], [69.5, 0.62, 0.3], [71, 0.85, 0.3], [76, 0.85, 0.25], [78.4, 1.15, 0.2], [90, 1.15, 0.35]], words: ['ямщик'], long: 347.6 },
  '1873-1886': { name: 'Чайковский, «Октябрь. Осенняя песнь»', from: 2.3, to: 38, gain: 5, in: 0.3, down: [0.6, 5], far: 0.6, words: ['октябр', 'осенн', 'чайковск'], long: 285.7 },
  '1886-1898': { name: 'Южнорусский плясовой наигрыш', from: 3.66, to: 34, gain: 0.95, in: 0, down: [0.6, 6], far: 0, words: ['плясовой наигрыш'], long: 381.1 },
  // не переходы, а места внутри года. where: где звучит, этой строкой их и показывать в списке
  nachalo: { where: 'Рассвет в начале, 1800 год', name: '«Ты взойди, ясное солнышко»', from: 1.7, to: 58.4, gain: 0.55, in: 0.3, down: [0.45, 10], far: 0, words: ['взойди'], long: 335.6 },
  snop: { where: 'Вопрос про последний сноп, 1898 год', name: '«Ой, то не вечер»', from: 213.2, to: 265, gain: 0.55, in: 0.8, down: [0.4, 4], far: 0.6, words: ['не вечер'], long: 265.8 },
  plennye: { where: 'Двенадцать отставших у дороги, 1812 год', name: '«Не для меня»', from: 5.9, to: 26.4, gain: 0.42, in: 0.2, down: [0.55, 5], far: 0, words: ['не для меня'], long: 190.1 }
}

const plain = s => s.normalize('NFC').toLowerCase().replaceAll('ё', 'е').replace(/[_\s]+/g, ' ')
const done = r => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error) })
const length = file => new Promise(yes => { const a = new Audio(); const url = URL.createObjectURL(file); const end = v => { URL.revokeObjectURL(url); yes(v) }; a.preload = 'metadata'; a.onloadedmetadata = () => end(a.duration); a.onerror = () => end(0); a.src = url })

// бывает, что внутри файла .mp3 лежит m4a: говорим браузеру правду, иначе он может его не открыть
const honest = async f => { const head = new TextDecoder('latin1').decode(await f.slice(4, 8).arrayBuffer()); return head === 'ftyp' ? new File([f], f.name, { type: 'audio/mp4' }) : f }

// насколько файл похож на запись этого перехода: 3 имя и длина, 2 только имя, 1 только длина, 0 не она
const rate = (key, name, long) => { const p = PIECES[key]; const n = p.words.some(w => plain(name).includes(w)); const d = Math.abs(p.long - long); return !(long > p.from + 5) ? 0 : n ? (d < 1.2 ? 3 : 2) : d < 0.4 ? 1 : 0 }

// громкость и даль на этой секунде записи
const ride = (points, sec) => { const i = points.findIndex(q => q[0] > sec); if (i < 1) return points.at(i).slice(1); const [a, b] = [points[i - 1], points[i]]; const k = (sec - a[0]) / (b[0] - a[0]); return [1, 2].map(j => a[j] + (b[j] - a[j]) * k) }
const dull = far => 18000 * (1700 / 18000) ** far

export class Muzyka {
  constructor () { this.files = {}; this.set = {}; this.now = null; document.addEventListener('visibilitychange', () => { const el = this.now?.el; if (!el) return; if (document.hidden) el.pause(); else el.play().catch(() => {}) }) }

  // ---- записи в браузере
  async open () { const r = indexedDB.open('derevnya-muzyka', 1); r.onupgradeneeded = () => r.result.createObjectStore('zapisi'); this.db = await done(r); const s = this.store(); const [keys, all] = await Promise.all([done(s.getAllKeys()), done(s.getAll())]); this.rates = {}; await Promise.all(keys.map(async (k, i) => { if (!PIECES[k]) return; const v = rate(k, all[i].name, await length(all[i])); if (v) { this.files[k] = all[i]; this.rates[k] = v } })) }
  store (mode = 'readonly') { return this.db.transaction('zapisi', mode).objectStore('zapisi') }
  has (key) { return !!this.files[key] }
  async add (files) {
    const took = []; const unknown = []; navigator.storage?.persist?.().catch(() => {})
    for (const raw of files) {
      const f = await honest(raw)
      const long = await length(f); let key = null; let v = 0; for (const k of Object.keys(PIECES)) { const q = rate(k, f.name, long); if (q > v) { v = q; key = k } }
      if (!key || v < (this.rates[key] || 0)) { unknown.push(f.name); continue }
      await done(this.store('readwrite').put(f, key)); this.files[key] = f; this.rates[key] = v; this.drop(key); if (!took.includes(key)) took.push(key)
    }
    return { took, unknown }
  }
  async clear () { this.out(0.2); await done(this.store('readwrite').clear()); for (const k of Object.keys(this.set)) this.drop(k); this.files = {}; this.rates = {} }
  drop (key) { const el = this.set[key]; delete this.set[key]; if (el && el !== this.now?.el) { el.removeAttribute('src'); URL.revokeObjectURL(el.url) } }

  // запись ставим на нужное место заранее, чтобы она вступила без задержки
  prepare (key) { if (!this.has(key)) return null; if (this.set[key]) return this.set[key]; const el = this.set[key] = new Audio(); el.preload = 'auto'; el.url = el.src = URL.createObjectURL(this.files[key]); el.currentTime = PIECES[key].from; return el }

  // ---- игра
  play (key, ctx, volume = 1, on = () => {}) {
    this.out(0.4); const el = this.prepare(key); if (!el || !ctx) return false; const p = PIECES[key]; delete this.set[key]
    const src = ctx.createMediaElementSource(el); const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = dull(p.far); const gain = ctx.createGain(); const level = ctx.createGain(); level.gain.value = volume; const guard = ctx.createDynamicsCompressor(); guard.threshold.value = -5; guard.knee.value = 4; guard.ratio.value = 12; guard.attack.value = 0.003
    let wet = null; src.connect(tone); tone.connect(gain); if (p.far) { const hall = ctx.createConvolver(); hall.buffer = this.hall(ctx); wet = ctx.createGain(); wet.gain.value = p.far * 0.7; tone.connect(hall); hall.connect(wet); wet.connect(gain) } gain.connect(level); level.connect(guard); guard.connect(ctx.destination)
    const t = ctx.currentTime; gain.gain.setValueAtTime(p.ride ? ride(p.ride, p.from)[0] : p.in ? 0 : p.gain, t); if (p.in) gain.gain.linearRampToValueAtTime(p.gain, t + p.in)
    const n = this.now = { key, p, el, ctx, gain, level, guard, on, ends: Infinity }; n.watch = setInterval(() => {
      const left = p.to - el.currentTime; if (left <= (p.tail ?? 2.5) || el.ended) { this.out(Math.max(0.3, left)); return }
      if (p.ride) { const [g, far] = ride(p.ride, el.currentTime); const now = ctx.currentTime; gain.gain.setTargetAtTime(g, now, 0.05); tone.frequency.setTargetAtTime(dull(far), now, 0.05); wet.gain.setTargetAtTime(far * 0.7, now, 0.05) }
    }, 40)
    if (Math.abs(el.currentTime - p.from) > 0.05) el.currentTime = p.from; el.play().catch(e => { console.warn('Музыка не включилась:', e.message); this.free(n) }); return true
  }
  show (key, ctx, volume, on) { return this.play(key, ctx, volume, on) }
  setVolume (v) { const n = this.now; if (n) n.level.gain.setTargetAtTime(v, n.ctx.currentTime, 0.05) }
  hold (n) { const g = n.gain.gain; const t = n.ctx.currentTime; const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); return t }
  down () { const n = this.now; if (!n?.p.down || n.ends !== Infinity) return; const t = this.hold(n); n.gain.gain.linearRampToValueAtTime(n.p.gain * n.p.down[0], t + n.p.down[1]) }
  out (sec = 5) { const n = this.now; if (!n) return; this.now = null; n.ends = sec; const t = this.hold(n); n.gain.gain.linearRampToValueAtTime(0, t + sec); clearInterval(n.watch); setTimeout(() => this.free(n), sec * 1000 + 80) }
  free (n) { if (n.free) return; n.free = true; if (this.now === n) this.now = null; clearInterval(n.watch); n.el.pause(); n.guard.disconnect(); n.gain.disconnect(); n.el.removeAttribute('src'); URL.revokeObjectURL(n.el.url); n.on() }

  // отзвук для «издалека»: короткий шум, который гаснет
  hall (ctx) { const n = Math.floor(ctx.sampleRate * 1.6); const b = ctx.createBuffer(2, n, ctx.sampleRate); let e = 0; for (const c of [0, 1]) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / ctx.sampleRate * 4.2) * Math.min(1, i / 600); if (!c) e = Math.sqrt(d.reduce((a, q) => a + q * q, 0)); for (let i = 0; i < n; i++) d[i] /= e } return b }
}

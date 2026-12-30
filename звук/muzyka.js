// Музыка между годами и внутри лет: у каждого места свой кусок записи. Сами записи на сайте и в репозитории не лежат.
// Их выбирает зритель кнопкой «Моя музыка», хранит их только его браузер (IndexedDB) и никуда не отправляет. Записи нет: место идёт без музыки.
//   const m = new Muzyka(); await m.open()
//   await m.add(files)                         // { took: ['metel'], unknown: ['имя.mp3'] }, took: ключи из RECORDS
//   m.play('1800-1812', ctx, 1)                // в начале перехода; ctx общий со звуком деревни, 1 это громкость
//   m.down()                                   // камера пошла вниз: музыка отступает, под ней проступают звуки года
//   m.out(5)                                   // зритель в деревне: стихла за 5 секунд
//   m.show('1800-1812', ctx, 1)                // послушать кусок отдельно от перехода, без тишины перед ним
//   m.at()                                     // которая секунда куска идёт сейчас, null: ничего не играет

// Файлы зрителя. Один файл служит нескольким местам. Секунды кусков сняты с этих самых файлов, поэтому другая запись той же вещи не подходит: узнаём по имени и длине вместе, а с чужим именем по длине до долей секунды
export const RECORDS = {
  rassvet: { name: 'Мусоргский, «Рассвет на Москве-реке»', words: ['мусоргск', 'рассвет на моск'], long: 399.45 },
  bogorodice: { name: 'Рахманинов, «Богородице Дево, радуйся»', words: ['богородиц'], long: 139.6 },
  grezy: { name: 'Чайковский, симфония «Зимние грёзы»', words: ['грез', 'winter dreams'], long: 2493.52 },
  metel: { name: 'Свиридов, «Метель»', words: ['метел'], long: 1773.7 },
  koncert: { name: 'Рахманинов, Концерт № 2', words: ['concerto no', 'концерт'], long: 2078.65 },
  borodin: { name: 'Бородин, «Ноктюрн»', words: ['borodin', 'бородин', 'notturno', 'ноктюрн'], long: 440.04 },
  kalinnikov: { name: 'Калинников, Симфония № 1, часть 2', words: ['калинников', 'kalinnikov'], long: 389.26 },
  horovod: { name: 'Хороводная плясовая', words: ['хороводн'], long: 205.38 },
  sharmanschik: { name: 'Шуберт и Лист, «Шарманщик»', words: ['leiermann', 'шарманщик'], long: 135.64 },
  dvor: { name: 'Шуберт и Лист, «Постоялый двор»', words: ['wirtshaus', 'постоялый двор'], long: 290.97 },
  kizhe: { name: 'Прокофьев, «Поручик Киже», «Рождение Киже»', words: ['birth of kij', 'рождение киже'], long: 250 },
  troyka: { name: 'Прокофьев, «Поручик Киже», «Тройка»', words: ['troika'], long: 154.02 },
  pohorony: { name: 'Прокофьев, «Поручик Киже», «Похороны Киже»', words: ['burial of kij', 'похороны киже'], long: 373.91 },
  ostrov: { name: 'Рахманинов, «Остров мёртвых»', words: ['isle of the dead', 'остров мертвых'], long: 1500.54 }
}

// rec: из какого файла. from, to: секунды записи. gain: во сколько раз громче. in: за сколько секунд нарастает. down: до какой доли стихает на спуске и за сколько секунд
// far: 0 рядом (обычно), 1 издалека (без верха, с отзвуком). tail: за сколько секунд стихает в конце куска, обычно 2.5
// Дальше секунды считаются от начала куска, вместе с lag. lag: столько тишины перед первой нотой. ride: громкость меняется по ходу, [секунда, громкость], тогда gain и in не нужны, а down это доля от неё. mark: сюда переход ставит свой звук
// jump: [откуда, куда], секунды записи: доиграли до первой, продолжаем со второй. Место для шва выбирать в паузе и сводить к нему ride до нуля.
// seams: швы без паузы, их может быть сколько угодно: [доиграли до, продолжаем с, за сколько секунд одно место записи наплывает на другое]. Два проигрывателя по очереди: следующий пускаем заранее и беззвучно, чтобы к шву он шёл секунда в секунду
// over: за сколько секунд стихает музыка, которая играла до этой, обычно 0,4
// sink: пока этот кусок долго стихает под следующим, он уходит как под воду: [до скольких герц срезать верх, во сколько раз замедлить]
export const PIECES = {
  // тихая половина молитвы, вершина хора над пушками, спуск на последних словах
  '1800-1812': { rec: 'bogorodice', name: 'Рахманинов, «Богородице Дево, радуйся»', from: 68.6, to: 112, gain: 0.62, in: 0.8, down: [0.8, 6] },
  '1812-1837': { rec: 'metel', name: 'Свиридов, «Метель», «Романс»', from: 658.5, to: 706, gain: 6.5, in: 0.6, down: [0.7, 6] },
  // осень со скрипкой до снега, в метели пауза, с садом вступает весна с флейтой
  '1837-1861': { rec: 'metel', name: 'Свиридов, «Метель», «Весна и осень»', from: 544.6, jump: [565.5, 473.8], to: 508, ride: [[0, 0], [1, 6.5], [18, 6.5], [20.9, 0], [21.2, 0], [23, 3.4], [34, 3], [44, 2.4]], down: [0.8, 6] },
  // рояль бьёт колоколом, пока едем и садимся в траву. На 27,2 прямо перед нами паровоз, и вступает весь оркестр. Гудок ложится на последний удар перед ним. Тема кончает фразу, когда камера уже в деревне
  '1861-1873': { rec: 'koncert', name: 'Рахманинов, Концерт № 2, часть 1', from: 0, to: 72, lag: 1.8, mark: 25.2, ride: [[0, 3.4], [12, 2.6], [22, 1.4], [27, 0.9], [44, 0.9], [52, 0.75], [64, 0.75], [68, 1]] },
  '1873-1886': { rec: 'borodin', name: 'Бородин, «Ноктюрн»', from: 2, to: 55, gain: 1.6, in: 0.3, down: [0.75, 4] },
  // к избе идём под один ветер. С арфой и скрипками, мерными, как часы, подходим вплотную, в темноте поют низкие голоса. Доска срывается, и та же мелодия вступает наверху, у деревянных духовых. Фраза кончается на первом кадре 1898 года, перед самоваром
  '1886-1898': { rec: 'kalinnikov', name: 'Калинников, Симфония № 1, часть 2', from: 4.15, jump: [20.1, 35.15], to: 55.8, lag: 4.45, ride: [[0, 10], [9.2, 10], [10, 2.8], [19.9, 2.6], [20.3, 0], [20.5, 0], [21, 5.5], [24, 5], [28, 4], [29, 2.8], [41, 2.8]] },
  // не переходы, а места внутри года. where: где звучит, этой строкой их и показывать в списке
  nachalo: { rec: 'rassvet', where: 'Рассвет в начале, 1800 год', name: 'Мусоргский, «Рассвет на Москве-реке»', from: 19.2, to: 81, gain: 1, in: 0.3, down: [0.45, 10] },
  // одно фортепиано. Пустая квинта с первого плана, где отставшие одни, мелодия со второго. Паузы в записи настоящие, их не заполнять
  plennye: { rec: 'sharmanschik', where: 'Двенадцать отставших у дороги, 1812 год', name: 'Шуберт и Лист, «Шарманщик»', from: 0.3, to: 134, gain: 5, in: 0.2, down: [0.6, 5], tail: 1 },
  // вступает на живой странице, когда люди замолчали (деревня/src/listy.js), и идёт дальше над вечерней деревней. Громкая середина прибрана
  'posle-1812': { rec: 'dvor', where: 'После ответа, 1812 год', name: 'Шуберт и Лист, «Постоялый двор»', from: 0.4, to: 281, ride: [[0, 3.2], [60, 3], [95, 2.5], [160, 2.5], [185, 2], [192, 0.9], [240, 0.9], [244, 2.8], [281, 2.8]] },
  // фильм 1837 года, секунды от рассвета. Далёкий корнет над пустой дорогой, на 8-й секунде барабан и флейта, игрушечный парад для ожидания. Корнет записан очень тихо, отсюда такой ride
  'kizhe-1': { rec: 'kizhe', where: 'Ждут наследника с рассвета, 1837 год', name: 'Прокофьев, «Поручик Киже», «Рождение Киже»', from: 1.05, jump: [9.1, 34.35], to: 49.95, ride: [[0, 24], [7.7, 24], [8, 0], [8.2, 0], [8.3, 8], [23.6, 8]], tail: 0.3 },
  // карета, от пыли вдали (23,5). Две секунды тишины, бубенцы с гребня (25,8), весь оркестр в ту секунду, когда камера снова на обочине (41), и к пустой дороге (47) всё стихло
  'kizhe-2': { rec: 'troyka', where: 'Карета едет мимо, 1837 год', name: 'Прокофьев, «Поручик Киже», «Тройка»', from: 16.65, to: 38.9, lag: 2.16, ride: [[0, 0.5], [5, 0.7], [7, 1], [17.2, 1], [17.6, 1.9], [20, 1.9], [24.2, 0]], tail: 0.3 },
  // дождь смывает побелку, от первой капли (57,5). Тот же корнет, что на рассвете, теперь один. Соло длится ровно до серой деревни
  'kizhe-3': { rec: 'pohorony', where: 'Дождь и побелка, 1837 год', name: 'Прокофьев, «Поручик Киже», «Похороны Киже»', from: 0.9, to: 26.3, ride: [[0, 5], [4, 7], [16, 7], [18, 6], [26, 6]], tail: 0.6 },
  'posle-1861': { rec: 'metel', where: 'После ответа, 1861 год', name: 'Свиридов, «Метель», «Пастораль»', from: 977.6, to: 1103, ride: [[0, 0], [1.5, 3], [45, 2.2], [66, 1.3], [92, 1.2], [96, 2.2], [125, 2.2]] },
  'posle-1873': { rec: 'metel', where: 'После ответа, 1873 год', name: 'Свиридов, «Метель», «Тройка»', from: 20.6, to: 118, ride: [[0, 0], [1.5, 6], [8, 4], [66, 3.4], [76, 1.8], [90, 1.4]] },
  // светло и беззаботно: с середины фильма до ответа
  snop: { rec: 'metel', where: 'Август и последний сноп, 1898 год', name: 'Свиридов, «Метель», «Вальс»', from: 187.4, to: 449, ride: [[0, 1], [104, 1], [107, 2.8], [151, 2.8], [152.6, 1], [262, 1]], down: [0.45, 5] },
  'posle-1898': { rec: 'horovod', where: 'Хоровод вечером, 1898 год', name: 'Хороводная плясовая', from: 4.6, to: 203, gain: 0.55, in: 3, far: 0.55, sink: [380, 0.93] },
  // последний кадр века (деревня/src/horovod.js: SONG, SEAM, WAVE, HUSH, LAST). Только тихие места пьесы, без вершин: первая минута, где в басах качается вода, и последняя, где это качание возвращается и замирает.
  // Шов один, на 48-й секунде: то же качание, та же громкость. Последняя тихая волна на 58-й, затишье с 63-й, последний аккорд держится до 1468,4 записи. С 1472-й секунды в записи хлопают, туда не заходить
  // Плясовая под музыкой не просто стихает: over ведёт её 59 секунд, а sink топит, глуше и чуть ниже
  'groza-1898': { rec: 'ostrov', where: 'Хоровод перед грозой, 1898 год', name: 'Рахманинов, «Остров мёртвых»', from: 4.29, seams: [[52.4, 1415.04, 1.4]], to: 1469.6, over: 59, ride: [[0, 0], [4, 1.8], [15, 3.2], [30, 3.4], [38, 3.0], [48, 3.3], [55, 3.3], [58, 2.8], [61, 3], [66, 4.4], [78, 5.4], [94, 6.4], [101, 7]], tail: 1.1 },
}

const plain = s => s.normalize('NFC').toLowerCase().replaceAll('ё', 'е').replace(/[_\s]+/g, ' ')
const done = r => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error) })
const length = file => new Promise(yes => { const a = new Audio(); const url = URL.createObjectURL(file); const end = v => { URL.revokeObjectURL(url); yes(v) }; a.preload = 'metadata'; a.onloadedmetadata = () => end(a.duration); a.onerror = () => end(0); a.src = url })

// бывает, что внутри файла .mp3 лежит m4a: говорим браузеру правду, иначе он может его не открыть
const honest = async f => { const head = new TextDecoder('latin1').decode(await f.slice(4, 8).arrayBuffer()); return head === 'ftyp' ? new File([f], f.name, { type: 'audio/mp4' }) : f }

// тот ли это файл: 2 имя и длина, 1 только длина, 0 не он
const rate = (id, name, long) => { const r = RECORDS[id]; const d = Math.abs(r.long - long); return d < 1.2 && r.words.some(w => plain(name).includes(w)) ? 2 : d < 0.4 ? 1 : 0 }

// громкость на этой секунде куска
const ride = (points, sec) => { const i = points.findIndex(q => q[0] > sec); if (i < 1) return points.at(i)[1]; const [a, b] = [points[i - 1], points[i]]; return a[1] + (b[1] - a[1]) * (sec - a[0]) / (b[0] - a[0]) }
const cuts = p => p.seams || (p.jump ? [p.jump] : []); const ROLL = 1.6      // за сколько секунд до шва пускаем следующий проигрыватель
// из каких частей записи сложен кусок: [с какой секунды записи, до какой, с какой секунды куска]
const parts = p => { let s = 0; return [...cuts(p), [p.to]].map(([b], i, all) => { const a = i ? all[i - 1][1] : p.from; const q = [a, b, s]; s += b - a; return q }) }
const span = p => (p.lag || 0) + parts(p).reduce((k, [a, b]) => k + b - a, 0)
const dull = far => 18000 * (1700 / 18000) ** far

export class Muzyka {
  constructor () { this.files = {}; this.set = {}; this.now = null; document.addEventListener('visibilitychange', () => { const n = this.now; if (!n) return; for (const el of n.rolls ? [n.el, n.fresh] : [n.el]) if (document.hidden) el.pause(); else if (!(n.lag > 0)) el.play().catch(() => {}) }) }

  // ---- записи в браузере
  async open () { const r = indexedDB.open('derevnya-muzyka', 1); r.onupgradeneeded = () => r.result.createObjectStore('zapisi'); this.db = await done(r); const s = this.store(); const [keys, all] = await Promise.all([done(s.getAllKeys()), done(s.getAll())]); keys.forEach((k, i) => { if (RECORDS[k]) this.files[k] = all[i] }) }      // под другими ключами лежат записи прежнего списка, их не трогаем: уберёт clear
  store (mode = 'readonly') { return this.db.transaction('zapisi', mode).objectStore('zapisi') }
  has (key) { return !!this.files[PIECES[key]?.rec] }
  async add (files) {
    const took = []; const unknown = []; navigator.storage?.persist?.().catch(() => {})
    for (const raw of files) {
      const f = await honest(raw)
      const long = await length(f); const [id, v] = Object.keys(RECORDS).map(k => [k, rate(k, f.name, long)]).sort((a, b) => b[1] - a[1])[0]
      if (!v) { unknown.push(f.name); continue }
      await done(this.store('readwrite').put(f, id)); this.files[id] = f; for (const k in PIECES) if (PIECES[k].rec === id) this.drop(k); if (!took.includes(id)) took.push(id)
    }
    return { took, unknown }
  }
  async clear () { this.out(0.2); await done(this.store('readwrite').clear()); for (const k of Object.keys(this.set)) this.drop(k); this.files = {} }
  drop (key) { const el = this.set[key]; delete this.set[key]; if (el && el !== this.now?.el) { el.removeAttribute('src'); URL.revokeObjectURL(el.url) } }

  // запись ставим на нужное место заранее, чтобы она вступила без задержки
  prepare (key) { if (!this.has(key)) return null; if (this.set[key]) return this.set[key]; const el = this.set[key] = new Audio(); el.preload = 'auto'; el.url = el.src = URL.createObjectURL(this.files[PIECES[key].rec]); el.currentTime = PIECES[key].from; return el }

  // ---- игра
  play (key, ctx, volume = 1, on = () => {}, lag = PIECES[key]?.lag || 0) {
    const p = PIECES[key]; this.fading?.(); this.out(this.has(key) && ctx && p.over || 0.4); const el = this.prepare(key); if (!el || !ctx) return false; delete this.set[key]
    const src = ctx.createMediaElementSource(el); const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = dull(p.far || 0); const gain = ctx.createGain(); const level = ctx.createGain(); level.gain.value = volume; const guard = ctx.createDynamicsCompressor(); guard.threshold.value = -5; guard.knee.value = 4; guard.ratio.value = 12; guard.attack.value = 0.003
    let wet = null; let fresh = null; const first = ctx.createGain(); src.connect(first); first.connect(tone); tone.connect(gain);
    // следующая часть куска с seams ждёт своей секунды в отдельном проигрывателе
    el.fade = first; const rack = (i, a) => { const [, to, melt] = p.seams[i]; a.currentTime = to - melt / 2 - ROLL }; if (p.seams) { fresh = new Audio(); fresh.preload = 'auto'; fresh.url = fresh.src = el.url; fresh.preservesPitch = false; rack(0, fresh); fresh.fade = ctx.createGain(); fresh.fade.gain.value = 0; ctx.createMediaElementSource(fresh).connect(fresh.fade); fresh.fade.connect(tone) }
    if (p.far) { const hall = ctx.createConvolver(); hall.buffer = this.hall(ctx); wet = ctx.createGain(); wet.gain.value = p.far * 0.7; tone.connect(hall); hall.connect(wet); wet.connect(gain) } gain.connect(level); level.connect(guard); guard.connect(ctx.destination)
    const start = () => el.play().catch(e => { console.warn('Музыка не включилась:', e.message); this.free(n) })
    const t = ctx.currentTime; gain.gain.setValueAtTime(p.ride ? ride(p.ride, 0) : p.in ? 0 : p.gain, t); if (p.in) gain.gain.linearRampToValueAtTime(p.gain, t + p.in)
    const n = this.now = { key, p, el, fresh, tone, part: 0, ctx, gain, level, guard, on, ends: Infinity, lag, was: performance.now(), share: 1 }; n.watch = setInterval(() => {
      const time = performance.now(); const dt = Math.min(1, (time - n.was) / 1000); n.was = time; if (n.lag > 0) { if (document.hidden) return; n.lag -= dt; if (n.lag <= 0) start() }
      const cut = cuts(p)[n.part]; if (cut && !p.seams) { if (el.currentTime >= cut[0]) { n.part++; el.currentTime = cut[1] } } else if (cut) this.seam(n, cut, rack)
      const at = this.at(n); const left = span(p) - at; if (left <= (p.tail ?? 2.5) || n.el.ended) { this.out(Math.max(0.3, left)); return }
      if (p.ride) { if (n.low) n.share = Math.max(p.down[0], n.share - dt * (1 - p.down[0]) / p.down[1]); gain.gain.setTargetAtTime(ride(p.ride, at) * n.share, ctx.currentTime, 0.05) }
    }, 40)
    if (Math.abs(el.currentTime - p.from) > 0.05) el.currentTime = p.from; if (!(lag > 0)) start(); return true
  }
  show (key, ctx, volume, on) { const yes = this.play(key, ctx, volume, on, 0); if (yes) this.now.trial = true; return yes }
  /** шов: следующий проигрыватель идёт рядом беззвучно и подстраивается под этот, потом одно место записи тает в другом */
  seam (n, [till, from, melt], rack) {
    const { el, fresh, ctx } = n; const left = till - melt / 2 - el.currentTime; if (left > ROLL || document.hidden) return; if (!n.rolls) { n.rolls = true; fresh.play().catch(() => {}); return }
    if (left > 0.03) { n.late = fresh.currentTime - from - (el.currentTime - till); fresh.playbackRate = fresh.seeking ? 1 : Math.min(1.25, Math.max(0.8, 1 - n.late * 3)); return }
    const t = ctx.currentTime + 0.02; const c = Array.from({ length: 33 }, (_, i) => Math.sin(i / 64 * Math.PI)); fresh.playbackRate = 1; fresh.fade.gain.setValueCurveAtTime(Float32Array.from(c), t, melt); el.fade.gain.setValueCurveAtTime(Float32Array.from(c).reverse(), t, melt); n.rolls = false; n.part++; n.el = fresh; n.fresh = el
    setTimeout(() => { if (n.freed) return; el.pause(); el.preservesPitch = false; if (n.p.seams[n.part]) rack(n.part, el) }, melt * 1000 + 160)
  }
  at (n = this.now) { if (!n) return null; const { p, el } = n; if (n.lag > 0) return (p.lag || 0) - n.lag; const [a, , s] = parts(p)[n.part]; return (p.lag || 0) + (n.part ? s + el.currentTime - a : Math.max(0, el.currentTime - a)) }
  setVolume (v) { const n = this.now; if (n) n.level.gain.setTargetAtTime(v, n.ctx.currentTime, 0.05) }
  hold (n) { const g = n.gain.gain; const t = n.ctx.currentTime; const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); return t }
  down () { const n = this.now; if (!n?.p.down || n.ends !== Infinity || n.low) return; n.low = true; if (n.p.ride) return; const t = this.hold(n); n.gain.gain.linearRampToValueAtTime(n.p.gain * n.p.down[0], t + n.p.down[1]) }
  out (sec = 5) { const n = this.now; if (!n) return; this.now = null; n.ends = sec; const t = this.hold(n); n.gain.gain.linearRampToValueAtTime(0, t + sec); clearInterval(n.watch); if (n.p.sink && sec > 6) this.sink(n, t, sec); setTimeout(() => this.free(n), sec * 1000 + 80); if (sec > 6) this.fading = (quick = 0.4) => { this.fading = null; if (n.freed) return; const t = this.hold(n); n.gain.gain.linearRampToValueAtTime(0, t + quick); setTimeout(() => this.free(n), quick * 1000 + 80) } }
  sink (n, t, sec) { const [hz, slow] = n.p.sink; const f = n.tone.frequency; f.setValueAtTime(f.value, t); f.exponentialRampToValueAtTime(hz, t + sec * 0.85); n.el.preservesPitch = false; n.watch = setInterval(() => { n.el.playbackRate = 1 + (slow - 1) * Math.min(1, (n.ctx.currentTime - t) / sec) }, 200) }
  free (n) { if (n.freed) return; n.freed = true; if (this.now === n) this.now = null; clearInterval(n.watch); for (const a of [n.el, n.fresh]) if (a) { a.pause(); if (a !== n.el) a.removeAttribute('src') } n.guard.disconnect(); n.gain.disconnect(); n.el.removeAttribute('src'); URL.revokeObjectURL(n.el.url); n.on() }

  // отзвук для «издалека»: короткий шум, который гаснет
  hall (ctx) { const n = Math.floor(ctx.sampleRate * 1.6); const b = ctx.createBuffer(2, n, ctx.sampleRate); let e = 0; for (const c of [0, 1]) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / ctx.sampleRate * 4.2) * Math.min(1, i / 600); if (!c) e = Math.sqrt(d.reduce((a, q) => a + q * q, 0)); for (let i = 0; i < n; i++) d[i] /= e } return b }
}

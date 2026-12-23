// Записывает, как звучит каждое место, в wav: ушами это не заменить, но видно громкость и состав.
// Одни места: MESTA=dvor,dub, без каких-то звуков: BEZ=Колокол,Коровы, только один: TOLKO=Колокол
//   python3 -m http.server 8123   (в папке звук), потом: node tools/zapis.mjs /куда/сложить [секунд]
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const out = process.argv[2] || '/tmp/zvuk'; const sec = +(process.argv[3] || 45); mkdirSync(out, { recursive: true })
const P = { dvor: [18.5, -32, 12, -25], prud: [-6, -165, 15, 17], doroga: [74, -112, 3.4, 1], holm: [-15, 88, 13, 157], dub: [-29.5, 8, 4.5, 50], verh: [-60, -116, 58, 30], prohod: null }
const b = await chromium.launch(); const page = await b.newPage(); page.on('pageerror', e => console.log('ошибка', e.message)); await page.goto('http://localhost:8123/')
const list = v => (process.env[v] || '').split(',').filter(Boolean)
const take = async ([key, p, sec, P, off, only]) => {
  const { Zvuk } = await import('./zvuk.js'); const sr = 44100; const c = new OfflineAudioContext(2, sr * sec, sr); let seed = 1898; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  const z = new Zvuk('./', { context: c, random }); const near = {}; const stops = ['dvor', 'prud', 'doroga', 'holm'].map(k => P[k])
  const where = t => { if (p) return p; const u = Math.min(2.999, t / sec * 3); const i = Math.floor(u); const k = Math.max(0, Math.min(1, (u - i - 0.4) / 0.3)); return stops[i].map((v, j) => v + (stops[i + 1][j] - v) * k) }
  z.hear(...where(0)); await z.build(1898, () => {}); z.out.gain.value = 1; for (const q of z.list) if (off.includes(q.name) || (only.length && !only.includes(q.name))) q.mute.gain.value = 0; z.tick()
  for (let t = 0.1; t < sec - 0.05; t += 0.1) c.suspend(t).then(() => { z.hear(...where(t)); z.tick(); for (const [n, q] of z.now()) if (q.near > 0.028) near[n] = Math.max(near[n] || 0, +q.near.toFixed(2)); c.resume() })
  const r = await c.startRendering(); const a = r.getChannelData(0); const d = r.getChannelData(1); const n = a.length; const buf = new Int16Array(n * 2); let peak = 0; for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(a[i]), Math.abs(d[i])); buf[2 * i] = Math.max(-1, Math.min(1, a[i])) * 32767; buf[2 * i + 1] = Math.max(-1, Math.min(1, d[i])) * 32767 }
  const u8 = new Uint8Array(buf.buffer); let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return { key, peak: +peak.toFixed(2), near, lost: z.lost, data: btoa(s) }
}
for (const key of list('MESTA').length ? list('MESTA') : Object.keys(P)) {
  const r = await page.evaluate(take, [key, P[key], sec, P, list('BEZ'), list('TOLKO')]); const pcm = Buffer.from(r.data, 'base64'); const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  writeFileSync(`${out}/${key}.wav`, Buffer.concat([h, pcm])); console.log(key, 'пик', r.peak, r.lost.length ? 'не загрузились ' + r.lost : '', Object.entries(r.near).sort((a, b) => b[1] - a[1]).map(([n, v]) => `${n} ${v}`).join(', '))
}
await b.close()

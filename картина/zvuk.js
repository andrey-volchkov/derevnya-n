// Звук картины. Время в ней стоит, поэтому люди молчат: слышно огонь, ветер, лошадей поблизости и собак далеко в деревне.
const GAP = 0.25 // запас по краям петли, см. prep/zvuki.py
const between = (a, b) => a + (b - a) * Math.random()

export class Sound {
  constructor (pic) { this.pic = pic; this.on = false }

  async toggle () {
    this.on = !this.on; if (!this.ctx) await this.build().catch(e => { this.ctx = null; this.on = false; throw e }); if (this.on) this.ctx.resume(); this.out.gain.setTargetAtTime(this.on ? 1 : 0, this.ctx.currentTime, this.on ? 0.7 : 0.25); return this.on
  }

  async build () {
    const c = this.ctx = new AudioContext({ latencyHint: 'playback' }); this.out = new GainNode(c, { gain: 0 }); const guard = new DynamicsCompressorNode(c, { threshold: -9, ratio: 10, knee: 8, attack: 0.004, release: 0.25 }); this.out.connect(guard).connect(c.destination)
    const names = ['ogon-1', 'ogon-2', 'veter', 'sobaka-1', 'sobaka-4', 'sobaka-6', 'loshad-1', 'loshad-2']; this.buf = {}; await Promise.all(names.map(async n => { const r = await fetch(`data/zvuk/${n}.mp3`); if (!r.ok) throw new Error('звук не пришёл: ' + n); this.buf[n] = await c.decodeAudioData(await r.arrayBuffer()) }))
    this.far = new ConvolverNode(c, { buffer: this.echo() }); this.far.connect(new GainNode(c, { gain: 0.8 })).connect(this.out); const loop = (name, gain, rate = 1) => { const b = this.buf[name]; const s = new AudioBufferSourceNode(c, { buffer: b, loop: true, loopStart: GAP, loopEnd: b.duration - GAP, playbackRate: rate }); const g = new GainNode(c, { gain }); const p = new StereoPannerNode(c); s.connect(g).connect(p).connect(this.out); s.start(0, GAP + Math.random() * 9); return { g: g.gain, p: p.pan, gain } }
    loop('veter', 0.32); this.fires = [loop('ogon-1', 0, 1), loop('ogon-2', 0, 0.93), loop('ogon-1', 0, 0.86)]; this.next = { horse: c.currentTime + 4.5, dog: c.currentTime + 9 }; addEventListener('visibilitychange', () => { if (this.on) document.hidden ? c.suspend() : c.resume() })
  }

  // отзвук открытого места: собаки лают за прудом, звук приходит размытым
  echo () { const c = this.ctx; const n = Math.floor(c.sampleRate * 1.8); const b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; y += ((Math.random() * 2 - 1) - y) * 0.35; d[i] = y * Math.exp(-t * 3.4) * Math.min(1, t * 30) } } return b }

  once (name, gain, pan, soft, wet) { const c = this.ctx; const s = new AudioBufferSourceNode(c, { buffer: this.buf[name], playbackRate: between(0.92, 1.06) }); const g = new GainNode(c, { gain }); const f = new BiquadFilterNode(c, { type: 'lowpass', frequency: soft, Q: 0.4 }); const p = new StereoPannerNode(c, { pan }); s.connect(f).connect(g).connect(p); if (wet) p.connect(this.far); if (wet < 1) p.connect(this.out); s.start() }

  // каждый кадр: огонь слышно оттуда, где он на полотне, ближний громче
  step (t) {
    if (!this.on || !this.fires) return; const c = this.ctx; const now = c.currentTime; const { head, eye, fire } = this.pic; if (now - (this.last || 0) < 0.12) return; this.last = now; const zone = [[0, 0], [0, 0], [0, 0]]; const lit = Math.min(1, Math.max(0, (t - 1) / 3))
    head.fire.slice(0, head.torches).forEach((f, i) => { const d = f.slice(0, 3).map((x, k) => x - eye[k]); const r = Math.hypot(...d); const x = d.reduce((a, v, k) => a + v * head.r[k], 0) / r; const w = fire[i] * 9 / (r * r + 9); const z = zone[x < -0.18 ? 0 : x < 0.18 ? 1 : 2]; z[0] += w; z[1] += w * x })
    zone.forEach(([w, x], i) => { this.fires[i].g.setTargetAtTime(Math.min(0.8, Math.sqrt(w) * 0.62) * lit, now, 0.15); this.fires[i].p.setTargetAtTime(w ? Math.max(-0.85, Math.min(0.85, x / w * 1.7)) : 0, now, 0.3) })
    if (now > this.next.horse) { this.next.horse = now + between(13, 27); this.once(Math.random() < 0.75 ? 'loshad-2' : 'loshad-1', between(0.16, 0.26), 0.7, 3800, 0.25) }
    if (now > this.next.dog) { this.next.dog = now + between(11, 24); this.once(['sobaka-1', 'sobaka-4', 'sobaka-6'][Math.floor(Math.random() * 3)], between(0.10, 0.20), between(-0.8, 0.2), 1500, 1) }
  }
}

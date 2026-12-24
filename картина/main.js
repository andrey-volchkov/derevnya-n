import { Picture, SHOT } from './kartina.js'

const $ = s => document.querySelector(s); const pic = window.pic = new Picture($('#canvas'))
const START = 5.2      // за сколько секунд картина пишется на глазах
pic.ready = pic.load().then(async () => {
  document.body.classList.add('ready'); if (SHOT) return; $('#tools').hidden = false; const { Sound } = await import('./zvuk.js').catch(() => ({})); const sound = window.sound = Sound ? new Sound(pic) : null; if (!sound) $('#sound').hidden = true
  let t0 = performance.now(); let last = t0; let n = 0; let sum = 0; let slow = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; const begin = () => { t0 = performance.now(); document.body.classList.remove('told') }
  addEventListener('resize', () => pic.resize()); $('#again').onclick = begin; if (sound) $('#sound').onclick = async () => { const b = $('#sound'); b.disabled = true; try { b.textContent = await sound.toggle() ? 'Выключить звук' : 'Включить звук' } catch { b.textContent = 'Звук не загрузился, нажми ещё раз' } b.disabled = false }
  const loop = now => {
    const t = (now - t0) / 1000; pic.draw(calm ? 20 : Math.max(0, t - 1.5), calm ? 99 : t); if (t > START) document.body.classList.add('told'); sound?.step(t)
    const d = now - last; last = now; if (d < 400) { sum += d; n++ } if (sum > 1000) { const ms = sum / n; const f = Math.round(1000 / ms); $('#fps').textContent = `${f} ${f % 10 === 1 && f % 100 !== 11 ? 'кадр' : f % 10 > 1 && f % 10 < 5 && (f % 100 < 10 || f % 100 > 20) ? 'кадра' : 'кадров'} в секунду`; if (ms > 30 && t > 7) slow++; else slow = 0; if (slow > 1 && pic.scale > 0.6) { pic.scale -= 0.1; pic.resize(); slow = 0 } sum = n = 0 } requestAnimationFrame(loop)
  }; requestAnimationFrame(loop)
}).catch(e => { $('#wait').textContent = 'Картина не открылась. Обнови страницу, а если не поможет, пришли мне эту строку: ' + e.message; throw e })

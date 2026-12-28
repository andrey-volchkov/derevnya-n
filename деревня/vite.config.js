import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'

// Метка данных: меняется вместе с файлами сцены, чтобы браузер не смешал новую страницу со старыми данными.
const DATA = new URL('./public/data/', import.meta.url)
const stamp = () => { const h = createHash('sha1'); if (existsSync(DATA)) for (const f of readdirSync(DATA).sort()) h.update(f).update(readFileSync(new URL(f, DATA))); return h.digest('hex').slice(0, 10) }

// Сколько байт весит каждый год: по этому числу закрашивается год на заставке.
const sizes = () => { const o = {}; if (!existsSync(DATA)) return o; const all = readdirSync(DATA); const size = f => statSync(new URL(f, DATA)).size; const common = all.filter(f => !/^(\d|lyudi|obozy|zhivnost)/.test(f)).reduce((a, f) => a + size(f), 0); for (const f of all) { const y = /^(\d+)/.exec(f); if (y) o[y[1]] = (o[y[1]] || common) + size(f) } return o }

// Звук делает своя сфера в соседней папке «звук». Здесь только кладём его рядом со страницей: список звуков года, записи и откуда они.
const SOUND = new URL('../звук/', import.meta.url); const lists = existsSync(SOUND) ? readdirSync(SOUND).filter(f => /^\d+\.json$/.test(f)) : []
const sound = { name: 'zvuk', apply: 'build', generateBundle () { for (const f of [...lists, ...['poezd.json'].filter(f => existsSync(new URL(f, SOUND))), 'istochniki.json', ...readdirSync(new URL('sounds/', SOUND)).map(f => 'sounds/' + f)]) this.emitFile({ type: 'asset', fileName: 'zvuk/' + f, source: readFileSync(new URL(f, SOUND)) }) } }

// Возы, звери и птицы одни на все годы, жители у каждого года свои, и нужны они не каждому: их вес считаем отдельно
const folk = () => Object.fromEntries(Object.keys(sizes()).map(y => [y, apart(new RegExp(`^(obozy|lyudi${{ 1898: '', 1837: '-1800', 1861: '-1800', 1873: '-1800', 1886: '-1812' }[y] ?? '-' + y}\\.)`))]))
const apart = what => existsSync(DATA) ? readdirSync(DATA).filter(f => what.test(f)).reduce((a, f) => a + statSync(new URL(f, DATA)).size, 0) : 0

// Страница лежит в подпапке GitHub Pages, поэтому все пути относительные.
export default defineConfig({
  base: './',
  define: { __DATA__: JSON.stringify(stamp()), __SIZES__: JSON.stringify(sizes()), __LYUDI__: JSON.stringify(folk()), __ZVERI__: apart(/^zhivnost/), __SOUNDS__: JSON.stringify(lists.map(f => parseInt(f))) },
  plugins: lists.length ? [sound] : [],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 }
})

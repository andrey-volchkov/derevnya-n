import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'

// Метка данных: меняется вместе с файлами сцены, чтобы браузер не смешал новую страницу со старыми данными.
const DATA = new URL('./public/data/', import.meta.url)
const stamp = () => { const h = createHash('sha1'); if (existsSync(DATA)) for (const f of readdirSync(DATA).sort()) h.update(f).update(readFileSync(new URL(f, DATA))); return h.digest('hex').slice(0, 10) }

// Сколько байт весит каждый год: по этому числу прибывают лепестки на заставке.
const sizes = () => { const o = {}; if (!existsSync(DATA)) return o; const all = readdirSync(DATA); const size = f => statSync(new URL(f, DATA)).size; const common = all.filter(f => !/^\d/.test(f)).reduce((a, f) => a + size(f), 0); for (const f of all) { const y = /^(\d+)/.exec(f); if (y) o[y[1]] = (o[y[1]] || common) + size(f) } return o }

// Страница лежит в подпапке GitHub Pages, поэтому все пути относительные.
export default defineConfig({
  base: './',
  define: { __DATA__: JSON.stringify(stamp()), __SIZES__: JSON.stringify(sizes()) },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 }
})

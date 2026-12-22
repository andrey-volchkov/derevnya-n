import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'

// Метка данных: меняется вместе с файлами сцены, чтобы браузер не смешал новую страницу со старыми данными.
const DATA = new URL('./public/data/', import.meta.url)
const stamp = () => { const h = createHash('sha1'); if (existsSync(DATA)) for (const f of readdirSync(DATA).sort()) h.update(f).update(readFileSync(new URL(f, DATA))); return h.digest('hex').slice(0, 10) }

// Страница лежит в подпапке GitHub Pages, поэтому все пути относительные.
export default defineConfig({
  base: './',
  define: { __DATA__: JSON.stringify(stamp()) },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 }
})

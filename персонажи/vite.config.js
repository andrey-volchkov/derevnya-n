import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Метка данных меняется вместе с файлами, чтобы браузер не смешал новую страницу со старыми данными.
const DATA = new URL('./public/data/', import.meta.url); const files = existsSync(DATA) ? readdirSync(DATA).sort() : []
const stamp = () => { const h = createHash('sha1'); for (const f of files) h.update(f).update(readFileSync(new URL(f, DATA))); return h.digest('hex').slice(0, 10) }
export default defineConfig({
  base: './',
  resolve: { alias: { three: fileURLToPath(new URL('./node_modules/three/build/three.module.js', import.meta.url)) } },      // код «Движка» лежит в соседней папке, но three у страницы один
  server: { fs: { allow: ['..'] } },
  define: { __DATA__: JSON.stringify(stamp()), __SIZES__: '{}', __TOTAL__: files.reduce((a, f) => a + statSync(new URL(f, DATA)).size, 0) || 1 },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 }
})

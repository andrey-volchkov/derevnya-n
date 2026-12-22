import { defineConfig } from 'vite'

// Страница лежит в подпапке GitHub Pages, поэтому все пути относительные.
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 }
})

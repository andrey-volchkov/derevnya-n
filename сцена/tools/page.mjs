// Общее для проверок: открывает собранную страницу (dist) в браузере без экрана.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff' }
const DIST = fileURLToPath(new URL('../dist', import.meta.url))
const playwright = () => { for (const from of [import.meta.url, '/usr/lib/node_modules/', '/opt/node22/lib/node_modules/']) try { return createRequire(from)('playwright') } catch {} throw new Error('Нужен playwright') }

export async function open ({ query = '', width = 1280, height = 720, root = process.env.ROOT || DIST } = {}) {
  const server = http.createServer((q, r) => {
    const file = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'))
    fs.readFile(file, (e, body) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'content-length': body.length }); r.end(body) })
  })
  await new Promise(done => server.listen(0, done))
  const browser = await playwright().chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 }); const seen = new Set()
  page.on('console', m => { const t = m.text().slice(0, 1500); if (!seen.has(t) && seen.size < 14 && !/GPU stall|swiftshader|KHR_parallel/i.test(t)) { seen.add(t); console.log(`[${m.type()}]`, t) } })
  page.on('pageerror', e => console.log('[ошибка]', e.message))
  await page.goto(`http://localhost:${server.address().port}/${query}`)
  return { page, close: async () => { await browser.close(); server.close() } }
}

import { onRequestGet } from './functions/api/niyam.ts'
import { createHash } from 'crypto'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'fs'
import path from 'path'
import { gzipSync } from 'node:zlib'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig, type Plugin } from 'vite'

/** Writes every file of the build into dist/sw.js, with a version that changes whenever any file changes —
 *  so the phone saves the whole app for offline, and each deploy installs as one complete new version. */
function precacheList(): Plugin {
  // Font subsets for scripts the app never shows (Cyrillic, Vietnamese, Greek) aren't saved; the browser fetches them online if ever needed.
  // The not-found page, search-engine files and link-preview picture are only for people and robots who are online.
  // Keep original photos available online, cache only their WebP copies.
  // Brahmavidya's handwriting is saved only once that book is opened (library.ts keepInk).
  const skip = /^brahmavidya\/|^(?:img\/[^/]+|yogi-cover|yogi-pages\/\d+)\.jpg$|(^|\/)(sw\.js|_headers|_redirects|404\.html|robots\.txt|sitemap\.xml|share\.jpg)$|\.map$|-(cyrillic|vietnamese|greek)(-ext)?-wght/
  return {
    name: 'precache-list',
    apply: 'build',
    closeBundle() {
      const dist = path.resolve(import.meta.dirname, 'dist')
      const walk = (dir: string): string[] =>
        readdirSync(dir).flatMap((f) => (statSync(path.join(dir, f)).isDirectory() ? walk(path.join(dir, f)) : [path.join(dir, f)]))
      const files = walk(dist).map((f) => path.relative(dist, f).split(path.sep).join('/')).filter((f) => !skip.test(f)).sort()
      // Keep plain JSON for the initial visit and browsers without native decompression.
      // Generate the alternatives after walking dist so only one copy is cached.
      // Use .bin because servers may decode .gz before it reaches Cache Storage.
      for (const name of ['subtopics.json', 'vato.json', 'diksha.json', 'brahmavidya.json']) {
        const file = path.join(dist, name)
        writeFileSync(file + '.bin', gzipSync(readFileSync(file), { level: 9 }))
      }
      // Stamp the page itself so About identifies the running app even during an update.
      const page = path.join(dist, 'index.html')
      // Set RELEASE_VERSION to the India date and daily production sequence before deploying.
      const release = readFileSync(path.join(import.meta.dirname, 'RELEASE_VERSION'), 'utf8').trim()
      if (!/^\d{4}\.\d{2}\.\d{2}\.\d{2,}$/.test(release)) throw new Error('Expected YYYY.MM.DD.NN in RELEASE_VERSION')
      const hash = createHash('sha256').update(readFileSync(path.join(dist, 'sw.js'))).update(release)
      for (const f of files) hash.update(f).update(readFileSync(path.join(dist, f)))
      const version = hash.digest('hex').slice(0, 12)
      const meta = `<meta name="app-version" content="${release}">`
      writeFileSync(page, readFileSync(page, 'utf8').replace('</head>', meta + '</head>'))
      const urls = ['/', ...files.filter((f) => f !== 'index.html').map((f) => `/${f}`)]
      // After the stamp: these must be the exact bytes that get deployed.
      const saved = [...urls, '/subtopics.json.bin', '/vato.json.bin', '/diksha.json.bin', '/brahmavidya.json.bin']
      const integrity = Object.fromEntries(saved.map((u) => [u, 'sha256-' + createHash('sha256').update(readFileSync(path.join(dist, u === '/' ? 'index.html' : u))).digest('base64')]))
      const sw = path.join(dist, 'sw.js')
      const src = readFileSync(sw, 'utf8')
        .replace('const VERSION = "dev"', `const VERSION = "${version}"`)
        .replace('const PRECACHE = []', `const PRECACHE = ${JSON.stringify(urls)}`)
        .replace('const INTEGRITY = {}', `const INTEGRITY = ${JSON.stringify(integrity)}`)
      if (src.includes('"dev"') || src.includes('PRECACHE = []') || src.includes('INTEGRITY = {}')) throw new Error('precache-list: placeholders not found in sw.js')
      writeFileSync(sw, src)
    },
  }
}

// `npm run dev:https` serves over https with a self-signed certificate, so phones on the same Wi-Fi get a
// secure address — browsers only allow copying pictures and sharing files on https (or localhost).
export default defineConfig(({ mode }) => ({
  plugins: [{
    name: 'niyam-preview',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/niyam', async (req, res) => {
        const result = await onRequestGet({request:new Request('http://localhost'+req.url)})
        res.writeHead(result.status, { 'Content-Type': 'application/json' }).end(await result.text())
      })
    },
  }, react(), tailwindcss(), precacheList(), ...(mode === 'https' ? [basicSsl()] : [])],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
}))

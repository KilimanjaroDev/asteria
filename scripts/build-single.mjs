// Packs the whole app into one HTML file that opens from disk with a double click, without a server:
// npm run build:single -> dist-single/Asteria.html. Meant for showing the app to someone, not for publishing:
// the test login (admin / 0000) works in it.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const outDir = join(root, 'dist-single')
const builtDir = join(root, 'node_modules/.tmp/single')

const TYPES = {
  '.glb': 'model/gltf-binary', '.task': 'application/octet-stream', '.wasm': 'application/wasm', '.js': 'text/javascript',
  '.mp3': 'audio/mpeg', '.png': 'image/png', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.txt': 'text/plain',
}

const testLogin = {
  name: 'test-login',
  enforce: 'pre',
  transform(code, id) {
    if (!id.replaceAll('\\', '/').endsWith('/src/App.tsx')) return
    if (!code.includes('import.meta.env.DEV &&')) this.error('The test login was not found in App.tsx.')
    return { code: code.replace('import.meta.env.DEV &&', 'true &&'), map: null }
  },
}

await build({
  root,
  logLevel: 'warn',
  plugins: [testLogin],
  build: { outDir: builtDir, emptyOutDir: true, chunkSizeWarningLimit: Infinity, rolldownOptions: { output: { codeSplitting: false } } },
  experimental: {
    renderBuiltUrl: (file, { hostType }) => (hostType === 'js' ? { runtime: `window.__fileUrl(${JSON.stringify(`/${file}`)})` } : undefined),
  },
})

/** Browsers let a page opened from disk read no other files, so it takes them from its own text. */
function servePackedFiles() {
  const urls = new Map()
  const find = (path) => document.querySelector(`script[data-file="${path}"]`)
  const read = (holder) => {
    const text = atob(holder.textContent)
    const bytes = new Uint8Array(text.length)
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
    return new Blob([bytes], { type: holder.dataset.type })
  }
  window.__fileUrl = (path) => {
    if (!urls.has(path)) urls.set(path, URL.createObjectURL(read(find(path))))
    return urls.get(path)
  }
  const fetchOutside = window.fetch.bind(window)
  window.fetch = async (request, options) => {
    const path = /\/models\/[\w./-]+$/.exec(typeof request === 'string' ? request : (request.url ?? String(request)))?.[0]
    const holder = path && find(path)
    if (!holder) return fetchOutside(request, options)
    const blob = read(holder)
    return new Response(blob, { headers: { 'Content-Type': blob.type, 'Content-Length': String(blob.size) } })
  }
}

const files = new Map()
for (const entry of await readdir(builtDir, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const path = join(entry.parentPath, entry.name)
  files.set(`/${relative(builtDir, path).replaceAll('\\', '/')}`, await readFile(path))
}

function take(path) {
  const file = files.get(path)
  if (!file) throw new Error(`${path} is missing from the build.`)
  files.delete(path)
  return file
}
const dataUrl = (path, file) => `data:${TYPES[extname(path)]};base64,${file.toString('base64')}`

let html = take('/index.html').toString()
const scripts = [...html.matchAll(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g)]
const styles = [...html.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)]
if (scripts.length !== 1 || styles.length !== 1) throw new Error('One script and one style sheet were expected.')

// Pictures used several times in the styles are written once, as variables; fonts cannot be variables.
const variables = new Map()
const css = take(styles[0][1]).toString().replace(/url\(["']?(\/[^"')]+)["']?\)/g, (_, path) => {
  const file = files.get(path)
  if (!file) throw new Error(`${path} from the styles is missing from the build.`)
  if (path.endsWith('.woff2')) return `url(${dataUrl(path, file)})`
  if (!variables.has(path)) variables.set(path, `--file-${variables.size}:url(${dataUrl(path, file)});`)
  return `var(${variables.get(path).split(':')[0]})`
})
const js = take(scripts[0][1]).toString().replace(/<(?=\/script|script|!--)/gi, '\\x3c')

const packed = [...files].map(([path, file]) => {
  const type = TYPES[extname(path)]
  if (!type) throw new Error(`The type of ${path} is not known.`)
  return `<script type="text/plain" data-file="${path}" data-type="${type}">${file.toString('base64')}</script>`
})

html = html
  .replace(scripts[0][0], '')
  .replace(styles[0][0], () => `<style>:root{${[...variables.values()].join('')}}${css}</style>`)
  .replace('href="/asteria.svg"', () => `href="${dataUrl('/asteria.svg', files.get('/asteria.svg'))}"`)
  .replace('</body>', () => `${packed.join('\n')}\n<script>(${servePackedFiles})()</script>\n<script type="module">${js}</script>\n</body>`)

await mkdir(outDir, { recursive: true })
await writeFile(join(outDir, 'Asteria.html'), html)
await rm(builtDir, { recursive: true, force: true })
console.log(`dist-single/Asteria.html, ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MB`)

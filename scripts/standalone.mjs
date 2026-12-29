import { build } from 'vite'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Buffer } from 'node:buffer'

const dir = resolve('.cache/standalone')
await build({
  mode: 'standalone',
  publicDir: false,
  resolve: { alias: [{ find: /\.worker\.ts\?worker$/, replacement: '.worker.ts?worker&inline' }] },
  build: {
    outDir: dir,
    emptyOutDir: true,
    assetsInlineLimit: 1024 * 1024,
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})

const assets = await readdir(resolve(dir, 'assets'))
const js = assets.filter((name) => name.endsWith('.js'))
const css = assets.filter((name) => name.endsWith('.css'))
if (js.length !== 1 || css.length !== 1 || assets.length !== 2)
  throw new Error(
    'Every script, font, worker and image must be embedded. Found ' + assets.join(', '),
  )

const get = (name) => readFile(resolve(dir, 'assets', name), 'utf8')
const script = (await get(js[0])).replace(/<\/script/gi, '<\\/script')
const style = await get(css[0])
const icon = 'data:image/svg+xml;base64,' + (await readFile('public/lens.svg')).toString('base64')
const licenses = []
for (const file of (await readdir('public/licenses')).sort())
  licenses.push(await readFile(resolve('public/licenses', file), 'utf8'))
const html = (await readFile(resolve(dir, 'index.html'), 'utf8'))
  .replace(/\s*<link rel="(?:apple-touch-icon|manifest)"[^>]+>/g, '')
  .replace('./lens.svg', () => icon)
  .replace(
    /<script type="module"[^>]+><\/script>/,
    () => '<script type="module">' + script + '</script>',
  )
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + style + '</style>')
  .replace(
    '</html>',
    () => '<!-- Font licenses\n' + licenses.join('\n').replaceAll('--', '- -') + '\n-->\n</html>',
  )
if (!html.includes(script) || !html.includes(style)) throw new Error('Unexpected HTML entry point')
await mkdir('dist', { recursive: true })
await writeFile('dist/HAR-Lens.html', html)
console.log(
  'Portable file: dist/HAR-Lens.html (' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB)',
)

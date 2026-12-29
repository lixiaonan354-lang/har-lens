// Run after build:offline. The optional argument is a clean checkout of the tagged source.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmod, copyFile, mkdir, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const source = resolve(process.argv[2] ?? '.')
const docs = fileURLToPath(new URL('../docs/', import.meta.url))
const work = resolve('.cache/showcase')
const output = resolve(work, 'files')
const kit = resolve(work, 'HAR-Lens')
const { practiceName, practiceArchive } = await import(
  pathToFileURL(resolve(source, 'src/features/guide/practice.ts')).href
)
const original = practiceArchive()
const capture = JSON.parse(original)
const requests = capture.log.entries
assert.equal(practiceName, 'har-lens-practice.har')
assert.equal(requests.length, 6)
for (const { request, response } of requests) {
  assert.equal(new URL(request.url).origin, 'https://store.example')
  assert.equal(request.headers.length, 0)
  assert.equal(request.cookies.length, 0)
  assert.equal(response.content.text, undefined)
}
const item = requests.find(({ request }) => request.url === 'https://store.example/products')
assert.equal(item.timings.wait, 840)
assert.equal(item.time, 876)
item.timings.wait += 200
item.time += 200

await rm(work, { force: true, recursive: true })
await mkdir(output, { recursive: true })
await mkdir(kit)
const app = 'HAR-Lens.html'
const archive = 'HAR-Lens-Starter.zip'
const clips = ['HAR-Lens-mobile.mp4', 'har-lens-demo-en.mp4', 'har-lens-demo.mp4']
await copyFile(resolve(source, 'dist', app), resolve(output, app))
await writeFile(resolve(output, practiceName), original)
for (const name of clips) await copyFile(resolve(docs, 'media', name), resolve(output, name))
for (const name of [app, practiceName]) await copyFile(resolve(output, name), resolve(kit, name))
await writeFile(resolve(kit, 'har-lens-practice-slower.har'), JSON.stringify(capture, null, 2))
await copyFile(resolve(docs, 'media/Start-here.txt'), resolve(kit, 'Start-here.txt'))
await copyFile(
  resolve(docs, 'examples/practice.zh-CN.md'),
  resolve(kit, 'har-lens-practice-report.md'),
)

// Keep entry order, permissions and DOS timestamps deterministic on Linux.
const files = [
  app,
  'Start-here.txt',
  practiceName,
  'har-lens-practice-slower.har',
  'har-lens-practice-report.md',
]
const epoch = new Date('2026-01-01T00:00:00Z')
for (const name of files) {
  await chmod(resolve(kit, name), 0o644)
  await utimes(resolve(kit, name), epoch, epoch)
}
execFileSync(
  'zip',
  ['-X', '-q', '-9', resolve(output, archive), ...files.map((name) => 'HAR-Lens/' + name)],
  {
    cwd: work,
    env: { ...process.env, TZ: 'UTC' },
  },
)

const checksums = []
for (const name of [app, archive, ...clips, practiceName]) {
  const buffer = await readFile(resolve(output, name))
  assert.ok(buffer.length > 0, name)
  checksums.push(createHash('sha256').update(buffer).digest('hex') + '  ' + name)
}
await writeFile(resolve(output, 'HAR-Lens-SHA256SUMS.txt'), checksums.join('\n') + '\n')
console.log('Created', checksums.length, 'downloads and checksums in', output)

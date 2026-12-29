import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

/** Freeze only this build's public UI assets. No directory walk, third-party URLs or runtime writes. */
export function offline(): Plugin {
  return {
    name: 'har-lens-offline',
    apply: (_, env) => env.command === 'build' && env.mode !== 'standalone',
    enforce: 'post',
    writeBundle({ dir }, bundle) {
      if (!dir) throw new Error('Missing output directory')
      const assets = [
        'index.html',
        'manifest.webmanifest',
        'lens.svg',
        'apple-touch-icon.png',
        'app-192.png',
        'app-512.png',
        ...Object.keys(bundle)
          .filter((file) => /^assets\/[\w.-]+\.(js|css|woff2|svg)$/.test(file))
          .sort(),
      ]
      const source = readFileSync(resolve('scripts/service-worker.js'), 'utf8')
      const revision = createHash('sha256').update(source)
      for (const asset of assets) revision.update(asset).update(readFileSync(resolve(dir, asset)))
      const worker = source
        .replace("'__PRECACHE__'", JSON.stringify(assets))
        .replace('__REVISION__', revision.digest('hex').slice(0, 20))
      writeFileSync(resolve(dir, 'sw.js'), worker)
    },
  }
}

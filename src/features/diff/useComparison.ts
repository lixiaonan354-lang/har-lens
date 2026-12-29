import { useEffect, useState } from 'react'
import type { HarDataset, NormalizedEntry } from '../../shared/types/har'
import type { ComparisonInput, ComparisonOutput } from './protocol'
import type { Comparison } from './diffEngine'

function project(entry: NormalizedEntry): NormalizedEntry {
  return {
    ...entry,
    privateFields: undefined,
    requestHeaders: [],
    responseHeaders: [],
    queryString: [],
  }
}

/** The parent keys the comparison by dataset identities and origin policy. */
export function useComparison(baseline: HarDataset, target: HarDataset, ignoreOrigin: boolean) {
  const [comparison, setComparison] = useState<Comparison | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const worker = new Worker(new URL('../../workers/diff.worker.ts', import.meta.url), {
      type: 'module',
    })
    const { entries: left, ...a } = baseline
    const { entries: right, ...b } = target
    let slot: 0 | 1 = 0
    let index = 0
    let timer = 0
    const send = (message: ComparisonInput) => worker.postMessage(message)
    const finish = () => {
      window.clearTimeout(timer)
      worker.terminate()
    }
    worker.onmessage = ({ data }: MessageEvent<ComparisonOutput>) => {
      finish()
      if (data.kind === 'result') setComparison(data.comparison)
      else setFailed(true)
    }
    worker.onmessageerror = worker.onerror = () => {
      finish()
      setFailed(true)
    }
    // Yield between bursts of structured cloning so a large comparison remains interruptible.
    const batch = () => {
      const start = performance.now()
      do {
        const list = slot === 0 ? left : right
        if (index >= list.length) {
          if (slot === 1) {
            send({ kind: 'compare', a, b, ignoreOrigin })
            return
          }
          slot = 1
          index = 0
        } else {
          send({ kind: 'batch', slot, entries: list.slice(index, index + 256).map(project) })
          index += 256
        }
      } while (performance.now() - start < 4)
      timer = window.setTimeout(batch, 0)
    }
    timer = window.setTimeout(batch, 0)
    return finish
  }, [baseline, target, ignoreOrigin])
  return { comparison, failed }
}

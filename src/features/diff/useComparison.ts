import { useEffect, useState } from 'react'
import CompareWorker from '../../workers/diff.worker.ts?worker'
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
    const { entries: left, ...a } = baseline
    const { entries: right, ...b } = target
    let slot: 0 | 1 = 0
    let index = 0
    let timer = 0
    let worker: Worker | undefined
    const finish = () => {
      window.clearTimeout(timer)
      worker?.terminate()
      worker = undefined
    }
    const fail = () => {
      finish()
      setFailed(true)
    }
    // Yield between bursts of structured cloning so a large comparison remains interruptible.
    const batch = () => {
      try {
        if (!worker) {
          worker = new CompareWorker()
          worker.onmessage = ({ data }: MessageEvent<ComparisonOutput>) => {
            finish()
            if (data.kind === 'result') setComparison(data.comparison)
            else setFailed(true)
          }
          worker.onmessageerror = worker.onerror = fail
        }
        const start = performance.now()
        do {
          const list = slot === 0 ? left : right
          if (index >= list.length) {
            if (slot === 1) {
              worker.postMessage({ kind: 'compare', a, b, ignoreOrigin } satisfies ComparisonInput)
              return
            }
            slot = 1
            index = 0
          } else {
            worker.postMessage({
              kind: 'batch',
              slot,
              entries: list.slice(index, index + 256).map(project),
            } satisfies ComparisonInput)
            index += 256
          }
        } while (performance.now() - start < 4)
        timer = window.setTimeout(batch, 0)
      } catch {
        fail()
      }
    }
    timer = window.setTimeout(batch, 0)
    return finish
  }, [baseline, target, ignoreOrigin])
  return { comparison, failed }
}

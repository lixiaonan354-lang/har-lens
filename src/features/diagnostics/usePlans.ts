import { useEffect, useMemo, useState } from 'react'
import type { HarDataset } from '../../shared/types/har'
import { preparePlans, projectEntry, type AuditInput, type AuditOutput } from './plans'

/** The workspace keys this hook's owner by dataset ID. */
export function usePlans(dataset: HarDataset) {
  const [result, setResult] = useState<AuditOutput | null>(null)
  const local = useMemo(
    () => (dataset.entries.length <= 500 ? preparePlans(dataset) : null),
    [dataset],
  )
  useEffect(() => {
    if (local) return
    let timer = 0
    let worker: Worker | undefined
    let offset = 0
    const { entries, ...info } = dataset
    const clean = () => {
      window.clearTimeout(timer)
      worker?.terminate()
    }
    const finish = (data: AuditOutput) => {
      clean()
      setResult(data)
    }
    const batch = () => {
      if (!worker) return
      const start = performance.now()
      do {
        worker.postMessage({
          entries: entries.slice(offset, offset + 192).map(projectEntry),
        } satisfies AuditInput)
        offset += 192
        if (offset >= entries.length) {
          worker.postMessage({ info } satisfies AuditInput)
          return
        }
      } while (performance.now() - start < 4)
      timer = window.setTimeout(batch, 0)
    }
    timer = window.setTimeout(() => {
      try {
        worker = new Worker(new URL('../../workers/diagnostics.worker.ts', import.meta.url), {
          type: 'module',
        })
        worker.onmessage = ({ data }: MessageEvent<AuditOutput>) => finish(data)
        worker.onerror = worker.onmessageerror = () => finish({ failed: true })
        batch()
      } catch {
        finish({ failed: true })
      }
    }, 0)
    return clean
  }, [dataset, local])
  return {
    plans: local ?? (result && 'plans' in result ? result.plans : null),
    failed: !!result && 'failed' in result,
  }
}

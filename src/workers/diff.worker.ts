import type { NormalizedEntry } from '../shared/types/har'
import { compareDatasets } from '../features/diff/diffEngine'
import type { ComparisonInput, ComparisonOutput } from '../features/diff/protocol'

const rows: [NormalizedEntry[], NormalizedEntry[]] = [[], []]

self.onmessage = ({ data }: MessageEvent<ComparisonInput>) => {
  if (data.kind === 'batch') {
    rows[data.slot].push(...data.entries)
    return
  }
  try {
    const comparison = compareDatasets(
      { ...data.a, entries: rows[0] },
      { ...data.b, entries: rows[1] },
      { ignoreOrigin: data.ignoreOrigin },
    )
    self.postMessage({ kind: 'result', comparison } satisfies ComparisonOutput)
  } catch {
    self.postMessage({ kind: 'error' } satisfies ComparisonOutput)
  }
}

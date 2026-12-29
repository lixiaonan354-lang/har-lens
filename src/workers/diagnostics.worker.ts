import { preparePlans, type AuditInput, type AuditOutput } from '../features/diagnostics/plans'
import type { NormalizedEntry } from '../shared/types/har'

const entries: NormalizedEntry[] = []
self.onmessage = ({ data }: MessageEvent<AuditInput>) => {
  if ('entries' in data) {
    entries.push(...data.entries)
    return
  }
  try {
    const plans = preparePlans({ ...data.info, entries })
    self.postMessage({ plans } satisfies AuditOutput)
  } catch {
    self.postMessage({ failed: true } satisfies AuditOutput)
  }
}

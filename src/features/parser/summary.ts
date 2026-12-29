import type { Breakdown, HarDatasetSummary, NormalizedEntry } from '../../shared/types/har'

function add(group: Map<string, Breakdown>, key: string, bytes: number) {
  const bucket = group.get(key)
  if (bucket) {
    bucket.count++
    bucket.bytes += bytes
  } else group.set(key, { key, count: 1, bytes })
}
function sorted(group: Map<string, Breakdown>) {
  return Array.from(group.values()).sort((a, b) => b.count - a.count || b.bytes - a.bytes)
}

export function summarize(entries: readonly NormalizedEntry[]): HarDatasetSummary {
  const waits: number[] = []
  let totalTransferBytes = 0,
    totalDecodedBytes = 0,
    errorCount = 0,
    failedCount = 0,
    protectedCount = 0
  let minStartMs = Infinity,
    maxEndMs = 0
  const categories = new Map<string, Breakdown>()
  const domains = new Map<string, Breakdown>()
  const statuses = new Map<string, Breakdown>()
  const protocols = new Map<string, Breakdown>()
  for (const e of entries) {
    const size = e.transferSize
    totalTransferBytes += size
    totalDecodedBytes += e.decodedSize
    if (e.status >= 400 && e.status < 600) errorCount++
    if (e.status === 0) failedCount++
    protectedCount += e.protectedCount
    if (e.hasWait) waits.push(e.phases.wait)
    minStartMs = Math.min(minStartMs, e.startTimeMs)
    maxEndMs = Math.max(maxEndMs, e.startTimeMs + e.durationMs)
    add(categories, e.resourceCategory, size)
    add(domains, e.domain, size)
    add(statuses, String(e.status), size)
    add(protocols, e.protocol, size)
  }
  if (!entries.length) minStartMs = 0
  waits.sort((a, b) => a - b)
  const mid = waits.length / 2
  const medianTtfbMs = ((waits[Math.ceil(mid) - 1] ?? 0) + (waits[Math.floor(mid)] ?? 0)) / 2
  return {
    totalRequests: entries.length,
    totalTransferBytes,
    totalDecodedBytes,
    totalDurationMs: maxEndMs - minStartMs,
    medianTtfbMs,
    p95TtfbMs: waits[Math.ceil(waits.length * 0.95) - 1] ?? 0,
    errorCount,
    failedCount,
    protectedCount,
    minStartMs,
    maxEndMs,
    totalSpanMs: maxEndMs - minStartMs,
    byCategory: sorted(categories),
    byDomain: sorted(domains),
    byStatus: sorted(statuses),
    byProtocol: sorted(protocols),
    onContentLoadMs: null,
    onLoadMs: null,
    fileSizeBytes: 0,
    parseTimeMs: 0,
    entryCount: entries.length,
    skippedCount: 0,
    invalidTimes: 0,
  }
}

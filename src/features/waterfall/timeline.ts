import { phaseKeys, type NormalizedEntry, type PhaseKey } from '../../shared/types/har'
import { entryName } from '../../shared/format'

export const rowHeight = 44
const overscan = 8
export interface TimeWindow {
  start: number
  end: number
}
export interface Marker {
  time: number
  name: string
  color: string
}

export function clampWindow(start: number, end: number, extent: number): TimeWindow {
  const full = Math.max(1, extent)
  const span = Math.min(full, Math.max(1, Math.abs(end - start)))
  const left = Math.min(full - span, Math.max(0, Math.min(start, end)))
  return { start: left, end: left + span }
}
export function zoom(range: TimeWindow, factor: number, extent: number, anchor = 0.5): TimeWindow {
  const width = range.end - range.start
  const pivot = range.start + width * anchor
  const next = Math.max(1, width * factor)
  return clampWindow(pivot - next * anchor, pivot + next * (1 - anchor), extent)
}
export function project(t: number, range: TimeWindow, width: number) {
  return ((t - range.start) / (range.end - range.start)) * width
}

export function ticksFor(range: TimeWindow, width: number): number[] {
  const rough = (range.end - range.start) / Math.max(1, width / 90)
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 2.5, 5, 10].find((step) => step * magnitude >= rough) ?? 10) * magnitude
  const ticks = []
  for (let i = Math.ceil(range.start / step); i * step < range.end && ticks.length < 100; i++)
    ticks.push(i * step)
  return ticks
}

/** Scroll pixels and table cells share a coordinate system, including overscanned rows. */
export function visibleSlice(top: number, height: number, length: number) {
  const block = Math.floor(Math.max(0, top) / rowHeight / overscan) * overscan
  // Keep the same canvas backing store at both ends. One block absorbs
  // rounding to the previous boundary, with one buffer on either side.
  const size = Math.min(length, Math.ceil(height / rowHeight) + 3 * overscan)
  const start = Math.min(length - size, Math.max(0, block - overscan))
  return { start, end: start + size }
}
export function hitTest(
  entries: readonly NormalizedEntry[],
  top: number,
  x: number,
  y: number,
  width: number,
  range: TimeWindow,
) {
  if (x < 0 || y < 0 || x >= width || width <= 0) return null
  const index = Math.floor((top + y) / rowHeight)
  const entry = entries[index]
  if (!entry) return null
  const localY = (top + y) % rowHeight
  if (Math.abs(localY - rowHeight / 2) > 10) return null
  const time = range.start + (x / width) * (range.end - range.start)
  const position = time - entry.startTimeMs
  if (position < 0 || position >= entry.durationMs) return null
  let elapsed = 0
  for (const key of phaseKeys) {
    elapsed += entry.phases[key]
    if (position < elapsed) return { index, key }
  }
  return null
}

export const phaseInfo: Record<PhaseKey, { name: string; color: string; advice: string }> = {
  blocked: {
    name: 'Blocked',
    color: '#8791ab',
    advice:
      'Time was spent in the browser queue. Check concurrent requests, priorities and connection limits.',
  },
  dns: {
    name: 'DNS',
    color: '#28c6c8',
    advice:
      'Resolving the host took the largest share. Check DNS and whether an early dns-prefetch is justified.',
  },
  connect: {
    name: 'TCP',
    color: '#f6a15d',
    advice:
      'Establishing the connection dominated. Reuse existing connections and limit new origins.',
  },
  ssl: {
    name: 'TLS',
    color: '#ab8aff',
    advice:
      'Negotiating TLS took the most time. Check connection reuse and consider preconnect for critical origins.',
  },
  send: {
    name: 'Send',
    color: '#e887bf',
    advice:
      'The browser spent the most time sending data. Check the request payload and upstream bandwidth.',
  },
  wait: {
    name: 'Waiting (TTFB)',
    color: '#42d6a5',
    advice:
      'Most time elapsed before the first byte arrived. Check origin latency, server work and cache hits.',
  },
  receive: {
    name: 'Download',
    color: '#68b7ff',
    advice:
      'Receiving the response dominated. Check its transfer size, encoding and available bandwidth.',
  },
  other: {
    name: 'Unattributed',
    color: '#b2b1bd',
    advice:
      'The recording does not explain the entire duration. Check how the source exported timings.',
  },
}

export type SortField = 'name' | 'status' | 'transferSize' | 'wait' | 'durationMs' | 'startTimeMs'
export interface SortRule {
  key: SortField
  descending: boolean
}
export const columns: Record<SortField, string> = {
  name: 'Name',
  status: 'Status',
  transferSize: 'Size',
  wait: 'TTFB',
  durationMs: 'Duration',
  startTimeMs: 'Start',
}
export const defaultSort: SortRule[] = [{ key: 'startTimeMs', descending: false }]

export function nextSort(sort: SortRule[], key: SortField, multi = false): SortRule[] {
  const existing = sort.find((s) => s.key === key)
  const descending = existing
    ? !existing.descending
    : !['startTimeMs', 'name', 'status'].includes(key)
  if (!multi) return [{ key, descending }]
  if (existing) return sort.map((s) => (s.key === key ? { key, descending } : s))
  return [...sort, { key, descending }]
}
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
export function sortEntries(entries: NormalizedEntry[], sort: SortRule[]): NormalizedEntry[] {
  return [...entries].sort((a, b) => {
    for (const rule of sort) {
      const key = rule.key
      const delta =
        key === 'name'
          ? collator.compare(entryName(a), entryName(b))
          : key === 'wait'
            ? a.phases.wait - b.phases.wait
            : a[key] - b[key]
      if (delta !== 0) return rule.descending ? -delta : delta
    }
    return 0
  })
}

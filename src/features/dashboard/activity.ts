import type { NormalizedEntry } from '../../shared/types/har'
export const slots = 92
/** Count overlapping requests per interval in O(n + slots) via a difference array. */
export function activity(entries: NormalizedEntry[], span: number) {
  const diff = new Int32Array(slots + 1)
  const index = (ms: number) => Math.min(slots - 1, Math.floor((ms / Math.max(1, span)) * slots))
  for (const entry of entries) {
    const start = index(entry.startTimeMs)
    const end = Math.min(
      slots,
      Math.max(
        start + 1,
        Math.ceil(((entry.startTimeMs + entry.durationMs) / Math.max(1, span)) * slots),
      ),
    )
    diff[start] = (diff[start] ?? 0) + 1
    diff[end] = (diff[end] ?? 0) - 1
  }
  let active = 0
  return Array.from({ length: slots }, (_, i) => (active += diff[i] ?? 0))
}

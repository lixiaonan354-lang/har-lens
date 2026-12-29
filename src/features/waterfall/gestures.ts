import { clampWindow, type TimeWindow } from './timeline'
import { dismissSheet } from '../../shared/useSheet'

export type InspectorLevel = 'peek' | 'expanded'

/** Never skip the intermediate stop. A downward flick while reading keeps the request open. */
export function inspectorStop(
  level: InspectorLevel | 'single',
  delta: number,
  elapsed: number,
  height: number,
) {
  if (level === 'peek' && dismissSheet(-delta, elapsed, height)) return 'expanded'
  if (level === 'expanded') return dismissSheet(delta, elapsed, height / 2) ? 'peek' : level
  return dismissSheet(delta, elapsed, height) ? 'closed' : level
}

export interface Contact {
  x: number
  y: number
}
export function pinch(a: Contact, b: Contact) {
  return { center: (a.x + b.x) / 2, distance: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)) }
}

/** Preserve the time under the initial midpoint as the user changes scale and pans. */
export function pinchWindow(
  range: TimeWindow,
  extent: number,
  width: number,
  from: ReturnType<typeof pinch>,
  to: ReturnType<typeof pinch>,
) {
  if (width <= 0) return range
  const span = range.end - range.start
  const pivot = range.start + span * Math.max(0, Math.min(1, from.center / width))
  const next = Math.max(1, Math.min(extent, (span * from.distance) / to.distance))
  const left = pivot - (next * to.center) / width
  return clampWindow(left, left + next, extent)
}

export function panWindow(range: TimeWindow, extent: number, offset: number) {
  return clampWindow(range.start + offset, range.end + offset, extent)
}

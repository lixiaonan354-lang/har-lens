import type { NormalizedEntry } from '../../shared/types/har'

export interface OverviewHighlights {
  slowest: NormalizedEntry[]
  largest: NormalizedEntry[]
  encodedBytes: number
}

const limit = 5

function keepTopFive(
  list: NormalizedEntry[],
  entry: NormalizedEntry,
  field: 'durationMs' | 'transferSize',
) {
  const value = entry[field]
  const last = list[limit - 1]
  if (last && value <= last[field]) return

  // Insert after ties, preserving the original order even at the cut-off.
  let position = list.length
  while (position && list[position - 1]![field] < value) position--
  list.splice(position, 0, entry)
  if (list.length > limit) list.pop()
}

/** Two fixed-size rankings and the compression numerator in one pass. */
export function overviewHighlights(entries: readonly NormalizedEntry[]): OverviewHighlights {
  const result: OverviewHighlights = { slowest: [], largest: [], encodedBytes: 0 }
  for (const entry of entries) {
    result.encodedBytes += entry.encodedSize
    keepTopFive(result.slowest, entry, 'durationMs')
    keepTopFive(result.largest, entry, 'transferSize')
  }
  return result
}

import type { Translate } from '../../i18n/locale'
import { bytes, duration } from '../../shared/format'
import { phaseKeys, type NormalizedEntry, type PhaseKey } from '../../shared/types/har'
import { phaseInfo } from './timeline'

interface Measurement {
  a: number | null
  b: number | null
  delta: number | null
}

interface PhaseComparison extends Measurement {
  key: PhaseKey
}

export interface RequestComparison {
  total: Measurement
  transfer: Measurement
  phases: PhaseComparison[]
  largest: PhaseComparison | null
}

function measure(a: number | null, b: number | null): Measurement {
  if (a === null || b === null) return { a, b, delta: null }
  const delta = b - a
  // Adding HAR phase fractions can leave a rounding residual on equal totals.
  return { a, b, delta: Math.abs(delta) <= Number.EPSILON * Math.max(a, b) * 8 ? 0 : delta }
}

// An explicit zero wait is a measurement. With no phases and no wait the
// importer has no evidence that either request completed instantaneously.
export function observedTime(entry: NormalizedEntry) {
  return entry.durationMs > 0 || entry.hasWait ? entry.durationMs : null
}

export function compareRequests(a: NormalizedEntry, b: NormalizedEntry): RequestComparison {
  const phase = (e: NormalizedEntry, k: PhaseKey) =>
    observedTime(e) === null || (k === 'wait' && !e.hasWait) ? null : e.phases[k]
  const phases = phaseKeys.map((key) => ({
    key,
    ...measure(phase(a, key), phase(b, key)),
  }))
  let largest: PhaseComparison | null = null
  for (const row of phases) {
    if (row.delta !== null && Math.abs(row.delta) > Math.abs(largest?.delta ?? 0)) largest = row
  }
  return {
    total: measure(observedTime(a), observedTime(b)),
    transfer: measure(a.transferSize, b.transferSize),
    phases,
    largest,
  }
}

export function difference(value: number | null, format = duration) {
  if (value === null) return '—'
  return (value > 0 ? '+' : value < 0 ? '−' : '') + format(Math.abs(value))
}

export function phaseLabel(key: PhaseKey, tr: Translate) {
  return key === 'wait' ? 'TTFB' : tr.label(phaseInfo[key].name)
}

// Only numbers and product labels reach the clipboard, regardless of the shield setting.
export function comparisonText(result: RequestComparison, tr: Translate) {
  function line(label: string, row: Measurement, format = duration) {
    return [
      label,
      row.a === null ? '—' : format(row.a),
      row.b === null ? '—' : format(row.b),
      difference(row.delta, format),
    ].join('\t')
  }
  return [
    'HAR Lens · ' + tr('Request comparison'),
    [tr('Metric'), 'A', 'B', 'B − A'].join('\t'),
    line(tr('Duration'), result.total),
    line(tr('Transferred'), result.transfer, bytes),
    ...result.phases.map((row) => line(phaseLabel(row.key, tr), row)),
  ].join('\n')
}

// Repeated paths come first. Keep only a handful of candidates even in a large trace.
export function suggestions(
  rows: readonly NormalizedEntry[],
  pinned: NormalizedEntry,
  query: string,
) {
  const term = query.trim().toLowerCase()
  const matches: NormalizedEntry[] = []
  const others: NormalizedEntry[] = []
  const limit = 6
  for (const row of rows) {
    if (row.id === pinned.id) continue
    if (term) {
      if (
        term.startsWith('#')
          ? '#' + row.id !== term
          : !(row.domain + row.pathname).toLowerCase().includes(term)
      )
        continue
      matches.push(row)
    } else if (row.origin === pinned.origin && row.pathname === pinned.pathname) matches.push(row)
    else if (others.length < limit) others.push(row)
    if (matches.length >= limit) break
  }
  return [...matches, ...others].slice(0, limit)
}

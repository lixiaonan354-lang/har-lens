import { bytes, count, duration } from '../../shared/format'
import { mdCell, reportUrl } from '../../shared/report'
import type { Comparison, Delta, DiffRow, Thresholds } from './diffEngine'

export const metrics = [
  { key: 'span', label: 'Load span', format: duration },
  { key: 'transfer', label: 'Transfer size', format: bytes },
  { key: 'requests', label: 'Requests', format: count },
  { key: 'p95', label: 'P95 TTFB', format: duration },
  { key: 'health', label: 'Health score', format: count },
] as const

export function signed(value: number, format: (n: number) => string) {
  return (value > 0 ? '+' : value < 0 ? '−' : '') + format(Math.abs(value))
}
export function percentage(delta: Delta) {
  if (delta.percent === null) return 'from zero'
  return signed(delta.percent, (n) => Number(n.toFixed(1)) + '%')
}

export function diffMarkdown(
  report: Comparison,
  rows: DiffRow[],
  thresholds: Thresholds,
  ignoreOrigin: boolean,
) {
  const lines = [
    '## HAR Lens · Release comparison',
    '',
    '| Metric | Baseline | Target | Change |',
    '| --- | ---: | ---: | ---: |',
  ]
  for (const { key, label, format } of metrics) {
    const d = report.metrics[key]
    lines.push(
      '| ' + [label, format(d.before), format(d.after), signed(d.value, format)].join(' | ') + ' |',
    )
  }
  const changed = rows.filter((r) => r.kind !== 'unchanged')
  const regressions = rows.filter((r) => r.kind === 'regressed')
  lines.push(
    '',
    '**' +
      count(regressions.length) +
      ' regressed** · ' +
      count(changed.length) +
      ' changes · ' +
      count(rows.length) +
      ' pairs including unmatched requests',
    '',
    'Thresholds: ' +
      thresholds.relative +
      '% and at least ' +
      thresholds.ms +
      ' ms or ' +
      bytes(thresholds.bytes) +
      ' in the same metric. Origin matching ' +
      (ignoreOrigin ? 'disabled.' : 'enabled.'),
    '',
    '| Request | Result | Match | Duration Δ | Transfer Δ | TTFB Δ | Regression hint |',
    '| --- | --- | --- | ---: | ---: | ---: | --- |',
  )
  for (const row of changed.slice(0, 50)) {
    const entry = row.after ?? row.before
    if (!entry) continue
    const path = mdCell(reportUrl(entry.url))
    lines.push(
      '| `' +
        path +
        '` | ' +
        [
          row.kind,
          row.confidence,
          signed(row.time.value, duration),
          signed(row.size.value, bytes),
          row.phases && row.before?.hasWait && row.after?.hasWait
            ? signed(row.phases.ttfbDelta, duration)
            : '—',
          row.hint ?? '—',
        ].join(' | ') +
        ' |',
    )
  }
  if (!changed.length) lines.push('| No material changes | — | — | — | — | — | — |')
  lines.push(
    '',
    'Shows up to 50 changes, regressions first. Headers, request bodies and query values are excluded. Review paths before sharing.',
  )
  return lines.join('\n')
}

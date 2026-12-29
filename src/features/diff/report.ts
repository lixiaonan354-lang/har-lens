import type { Translate } from '../../i18n/locale'
import { regressionHint } from './regression'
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

export function localizedHint(row: DiffRow, tr?: Translate) {
  if (tr?.language !== 'zh-CN' || !row.hint || !row.phases || !row.before || !row.after)
    return row.hint
  return regressionHint(
    row.phases,
    row.timeRegressed,
    row.size.value,
    row.before.hasWait && row.after.hasWait,
    true,
  )
}

export function diffMarkdown(
  report: Comparison,
  rows: DiffRow[],
  thresholds: Thresholds,
  ignoreOrigin: boolean,
  tr?: Translate,
) {
  const zh = tr?.language === 'zh-CN'
  const labelFor = (s: string) => tr?.label(s) ?? s
  const lines = [
    zh ? '## HAR Lens · 版本对比' : '## HAR Lens · Release comparison',
    '',
    zh ? '| 指标 | 基准版本 | 目标版本 | 变化 |' : '| Metric | Baseline | Target | Change |',
    '| --- | ---: | ---: | ---: |',
  ]
  for (const { key, label, format } of metrics) {
    const d = report.metrics[key]
    lines.push(
      '| ' +
        [labelFor(label), format(d.before), format(d.after), signed(d.value, format)].join(' | ') +
        ' |',
    )
  }
  const changed = rows.filter((r) => r.kind !== 'unchanged')
  const regressions = rows.filter((r) => r.kind === 'regressed')
  lines.push(
    '',
    zh
      ? '**' +
          count(regressions.length) +
          ' 条退化** · 共 ' +
          count(changed.length) +
          ' 项变化 · 对比 ' +
          count(rows.length) +
          ' 组请求（含未匹配项）'
      : '**' +
          count(regressions.length) +
          ' regressed** · ' +
          count(changed.length) +
          ' changes · ' +
          count(rows.length) +
          ' pairs including unmatched requests',
    '',
    zh
      ? '阈值为 ' +
          thresholds.relative +
          '%，且同一指标变化至少为 ' +
          thresholds.ms +
          ' ms 或 ' +
          bytes(thresholds.bytes) +
          '。' +
          (ignoreOrigin ? '忽略来源。' : '匹配来源。')
      : 'Thresholds: ' +
          thresholds.relative +
          '% and at least ' +
          thresholds.ms +
          ' ms or ' +
          bytes(thresholds.bytes) +
          ' in the same metric. Origin matching ' +
          (ignoreOrigin ? 'disabled.' : 'enabled.'),
    '',
    zh
      ? '| 请求 | 结果 | 匹配 | 耗时变化 | 传输量变化 | TTFB 变化 | 退化线索 |'
      : '| Request | Result | Match | Duration Δ | Transfer Δ | TTFB Δ | Regression hint |',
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
          labelFor(row.kind),
          labelFor(row.confidence),
          signed(row.time.value, duration),
          signed(row.size.value, bytes),
          row.phases && row.before?.hasWait && row.after?.hasWait
            ? signed(row.phases.ttfbDelta, duration)
            : '—',
          localizedHint(row, tr) ?? '—',
        ].join(' | ') +
        ' |',
    )
  }
  if (!changed.length)
    lines.push(
      zh
        ? '| 无显著变化 | — | — | — | — | — | — |'
        : '| No material changes | — | — | — | — | — | — |',
    )
  lines.push(
    '',
    zh
      ? '最多显示 50 项变化，退化项优先。已排除请求头、响应头、请求正文和查询参数值，分享前请检查路径。'
      : 'Shows up to 50 changes, regressions first. Headers, request bodies and query values are excluded. Review paths before sharing.',
  )
  return lines.join('\n')
}

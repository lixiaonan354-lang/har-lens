import type { HarDataset } from '../../shared/types/har'
import { bytes, duration, count } from '../../shared/format'
import { mdCell, reportUrl } from '../../shared/report'
import { categories, type Diagnostics, type Impact } from './types'

export function impactLabel(impact: Impact) {
  const { value, unit, label } = impact
  const amount =
    unit === 'bytes'
      ? bytes(value)
      : unit === 'ms'
        ? duration(value)
        : count(value) + ' request' + (value === 1 ? '' : 's')
  return amount + ' ' + label
}

function publicReport(dataset: HarDataset, diagnostics: Diagnostics) {
  const byId = new Map(dataset.entries.map((e) => [e.id, e]))
  const { totalRequests, totalTransferBytes, totalSpanMs, p95TtfbMs } = dataset.summary
  return {
    tool: 'HAR Lens',
    score: diagnostics.score,
    subscores: diagnostics.subscores,
    metrics: { totalRequests, totalTransferBytes, totalSpanMs, p95TtfbMs },
    findings: diagnostics.findings.map((f) => ({
      id: f.id,
      title: f.title,
      category: f.category,
      severity: f.severity,
      impact: f.impact,
      deduction: f.deduction,
      explanation: f.explanation,
      recommendation: f.recommendation,
      affected: f.entryIds.map((id) => {
        const entry = byId.get(id)
        return { id, url: reportUrl(entry?.url ?? ''), status: entry?.status }
      }),
    })),
  }
}

export function diagnosticsJson(dataset: HarDataset, diagnostics: Diagnostics) {
  return JSON.stringify(publicReport(dataset, diagnostics), null, 2)
}

export function diagnosticsMarkdown(dataset: HarDataset, diagnostics: Diagnostics) {
  const report = publicReport(dataset, diagnostics)
  const { metrics } = report
  const lines = [
    '## HAR Lens · Performance report',
    '',
    '**Health score: ' +
      report.score +
      '/100** · ' +
      count(metrics.totalRequests) +
      ' requests · ' +
      bytes(metrics.totalTransferBytes) +
      ' transferred · ' +
      duration(metrics.totalSpanMs) +
      ' load span · ' +
      duration(metrics.p95TtfbMs) +
      ' P95 TTFB',
    '',
    '| Category | Score |',
    '| --- | ---: |',
    ...categories.map((k) => '| ' + k + ' | ' + report.subscores[k] + ' |'),
    '',
    'The score averages four categories. The estimates below may overlap. Headers, query strings and bodies are excluded.',
    '',
  ]
  if (!report.findings.length) lines.push('No findings for the enabled rules.')
  for (const f of report.findings) {
    lines.push(
      '### ' + f.title + ' · ' + f.severity,
      '',
      '**' +
        impactLabel(f.impact) +
        '** · ' +
        f.category +
        ' −' +
        f.deduction +
        ' points · ' +
        f.affected.length +
        ' affected',
      '',
      f.explanation,
      '',
      '**Action** — ' + f.recommendation,
      '',
    )
    for (const item of f.affected.slice(0, 5))
      lines.push('- #' + item.id + ' `' + mdCell(item.url) + '`')
    if (f.affected.length > 5)
      lines.push('- ' + (f.affected.length - 5) + ' more in the JSON report')
    lines.push('')
  }
  return lines.join('\n')
}

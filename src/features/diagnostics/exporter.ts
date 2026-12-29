import type { HarDataset } from '../../shared/types/har'
import { bytes, duration, count } from '../../shared/format'
import { mdCell, reportUrl } from '../../shared/report'
import { buildPlan, simulate, type Plan, type Projection } from './simulator'
import { profiles } from './rules/profiles'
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

function publicReport(
  dataset: HarDataset,
  diagnostics: Diagnostics,
  plan = buildPlan(dataset, diagnostics),
  projection = simulate(plan, new Set()),
) {
  const byId = new Map(dataset.entries.map((e) => [e.id, e]))
  const { totalRequests, totalTransferBytes, totalSpanMs, p95TtfbMs } = dataset.summary
  return {
    tool: 'HAR Lens',
    sensitivity: diagnostics.sensitivity,
    thresholds: profiles[diagnostics.sensitivity],
    score: diagnostics.score,
    subscores: diagnostics.subscores,
    metrics: { totalRequests, totalTransferBytes, totalSpanMs, p95TtfbMs },
    fixFirst: plan.actions.slice(0, 3).map((a) => a.finding.id),
    simulation: projection,
    assumptions:
      'Scores assume selected findings are resolved. Byte estimates keep the largest saving per request. Time uses the largest single reduction. Actual results require a new recording.',
    findings: plan.actions.map(
      ({ finding: f, advice, estimatedBytesSaved, estimatedTimeSavedMs, projectedScoreGain }) => ({
        id: f.id,
        title: f.title,
        category: f.category,
        severity: f.severity,
        impact: f.impact,
        deduction: f.deduction,
        explanation: f.explanation,
        recommendation: f.recommendation,
        advice,
        estimatedBytesSaved,
        estimatedTimeSavedMs,
        projectedScoreGain,
        affected: f.entryIds.map((id) => {
          const entry = byId.get(id)
          return { id, url: reportUrl(entry?.url ?? ''), status: entry?.status }
        }),
      }),
    ),
  }
}

/** Only authored labels and numbers leave this boundary. No user strings, paths or snippets. */
export function aiFixContext(plan: Plan) {
  const { report, actions } = plan
  return [
    'Review my project for the following HAR Lens findings. Suggest small, testable code changes in priority order. Ask for missing files or deployment details. Do not assume the root cause.',
    'Profile ' +
      report.sensitivity +
      ' · health ' +
      report.score +
      '/100 · transfer ' +
      bytes(plan.totalBytes) +
      ' · span ' +
      duration(plan.spanMs),
    ...actions.map(
      ({ finding: f, advice: a, estimatedBytesSaved, estimatedTimeSavedMs }, i) =>
        i +
        1 +
        '. [' +
        a.priority +
        '] ' +
        f.title +
        ' (' +
        count(f.entryIds.length) +
        ' affected, ' +
        impactLabel(f.impact) +
        '). ' +
        a.action +
        ' · ' +
        a.language +
        ' · estimated ' +
        bytes(estimatedBytesSaved) +
        ' / ' +
        duration(estimatedTimeSavedMs) +
        '.',
    ),
    actions.length
      ? 'Estimates overlap. Preserve private cache boundaries and provide a verification step for each fix.'
      : 'No network findings. Suggest verification steps only.',
  ].join('\n')
}

export function diagnosticsJson(
  dataset: HarDataset,
  diagnostics: Diagnostics,
  plan?: Plan,
  projection?: Projection,
) {
  return JSON.stringify(publicReport(dataset, diagnostics, plan, projection), null, 2)
}

export function diagnosticsMarkdown(
  dataset: HarDataset,
  diagnostics: Diagnostics,
  plan?: Plan,
  projection?: Projection,
) {
  const report = publicReport(dataset, diagnostics, plan, projection)
  const { metrics, simulation: s } = report
  const fence = String.fromCharCode(96).repeat(3)
  const lines = [
    '## HAR Lens · Optimization prescription',
    '',
    '**Health score: ' +
      report.score +
      '/100** · ' +
      report.sensitivity +
      ' · ' +
      count(metrics.totalRequests) +
      ' requests · ' +
      bytes(metrics.totalTransferBytes) +
      ' transferred · ' +
      duration(metrics.totalSpanMs) +
      ' load span · ' +
      duration(metrics.p95TtfbMs) +
      ' P95 TTFB',
    '',
    '| Category | Current | Projected |',
    '| --- | ---: | ---: |',
    ...categories.map(
      (k) => '| ' + k + ' | ' + report.subscores[k] + ' | ' + s.projectedSubscores[k] + ' |',
    ),
    '',
    '**What-If** · ' +
      s.selected.length +
      ' selected · ' +
      s.projectedScore +
      '/100 projected · ' +
      bytes(s.estimatedBytesSaved) +
      ' estimated transfer saved · ' +
      duration(s.estimatedTimeSavedMs) +
      ' estimated time saved',
    '',
    report.assumptions,
    '',
    'The score averages four categories. Review sample paths and configuration before sharing or deploying. Raw headers, queries and bodies are excluded.',
    '',
  ]
  if (!report.findings.length) lines.push('No findings for the enabled rules.')
  else
    lines.push(
      '### Fix first',
      '',
      ...report.findings
        .slice(0, 3)
        .map((f, i) => i + 1 + '. ' + f.advice.action + ' · ' + f.advice.priority),
      '',
    )
  for (const f of report.findings) {
    lines.push(
      '### ' + f.title + ' · ' + f.severity + ' · ' + f.advice.priority,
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
      (s.selected.includes(f.id) ? '[Selected] ' : '') +
        'Estimated alone · ' +
        bytes(f.estimatedBytesSaved) +
        ' · ' +
        duration(f.estimatedTimeSavedMs) +
        ' · +' +
        f.projectedScoreGain +
        ' pts',
      '',
      f.advice.context,
      '',
      fence +
        (['HTML', 'JavaScript', 'Nginx'].includes(f.advice.language)
          ? f.advice.language.toLowerCase()
          : 'text'),
      f.advice.snippet,
      fence,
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

import type { Translate } from '../../i18n/locale'
import { findingText, adviceText } from './localize'
import type { HarDataset } from '../../shared/types/har'
import { bytes, duration, count } from '../../shared/format'
import { mdCell, reportUrl } from '../../shared/report'
import { buildPlan, simulate, type Plan, type Projection } from './simulator'
import { profiles } from './rules/profiles'
import { categories, type Diagnostics, type Impact } from './types'

export function impactLabel(impact: Impact, tr?: Translate) {
  const { value, unit, label } = impact
  const amount =
    unit === 'bytes'
      ? bytes(value)
      : unit === 'ms'
        ? duration(value)
        : tr?.language === 'zh-CN'
          ? count(value) + ' 条请求'
          : count(value) + ' request' + (value === 1 ? '' : 's')
  return amount + ' ' + label
}

function publicReport(
  dataset: HarDataset,
  diagnostics: Diagnostics,
  plan = buildPlan(dataset, diagnostics),
  projection = simulate(plan, new Set()),
  tr?: Translate,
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
      ({ finding, advice, estimatedBytesSaved, estimatedTimeSavedMs, projectedScoreGain }) => {
        const f = findingText(finding, diagnostics.sensitivity, tr)
        const formatted = adviceText(advice, tr)
        return {
          id: f.id,
          title: f.title,
          category: f.category,
          severity: f.severity,
          impact: f.impact,
          deduction: f.deduction,
          explanation: f.explanation,
          recommendation: f.recommendation,
          advice: {
            priority: formatted.priority,
            action: formatted.action,
            context: formatted.context,
            language: formatted.language,
            snippet: formatted.snippet,
          },
          estimatedBytesSaved,
          estimatedTimeSavedMs,
          projectedScoreGain,
          affected: f.entryIds.map((id) => {
            const entry = byId.get(id)
            return { id, url: reportUrl(entry?.url ?? ''), status: entry?.status }
          }),
        }
      },
    ),
  }
}

/** Only authored labels and numbers leave this boundary. No user strings, paths or snippets. */
export function aiFixContext(plan: Plan, tr?: Translate) {
  const { report, actions } = plan
  if (tr?.language === 'zh-CN')
    return [
      '请根据以下 HAR Lens 诊断结果检查代码。按优先级提出小步、可验证的修改。缺少代码或部署信息时先询问，不预设根因。',
      tr(report.sensitivity) +
        ' · 健康分 ' +
        report.score +
        '/100 · 传输量 ' +
        bytes(plan.totalBytes) +
        ' · 加载跨度 ' +
        duration(plan.spanMs),
      ...actions.map(({ finding, advice, estimatedBytesSaved, estimatedTimeSavedMs }, i) => {
        const f = findingText(finding, report.sensitivity, tr)
        return (
          i +
          1 +
          '. [' +
          tr(advice.priority) +
          '] ' +
          f.title +
          '（涉及 ' +
          count(f.entryIds.length) +
          ' 条请求，' +
          impactLabel(f.impact, tr) +
          '）。' +
          tr.label(advice.action) +
          ' · ' +
          tr.label(advice.language) +
          ' · 预计节省 ' +
          bytes(estimatedBytesSaved) +
          ' / ' +
          duration(estimatedTimeSavedMs)
        )
      }),
      actions.length
        ? '不同优化的收益可能重叠。保留私有资源的缓存边界，并给出每一项修改的验证步骤。'
        : '未发现网络问题，只需给出验证步骤。',
    ].join('\n')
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
        impactLabel(f.impact, tr) +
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
  tr?: Translate,
) {
  const report = publicReport(dataset, diagnostics, plan, projection, tr)
  const zh = tr?.language === 'zh-CN'
  const label = (v: string) => tr?.label(v) ?? v
  const { metrics, simulation: s } = report
  const fence = String.fromCharCode(96).repeat(3)
  const lines = [
    zh ? '## HAR Lens · 性能优化建议' : '## HAR Lens · Optimization prescription',
    '',
    zh
      ? '**健康分 ' +
        report.score +
        '/100** · ' +
        label(report.sensitivity) +
        ' · ' +
        count(metrics.totalRequests) +
        ' 条请求 · 传输量 ' +
        bytes(metrics.totalTransferBytes) +
        ' · 加载跨度 ' +
        duration(metrics.totalSpanMs) +
        ' · P95 TTFB ' +
        duration(metrics.p95TtfbMs)
      : '**Health score: ' +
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
    zh ? '| 维度 | 当前 | 预计 |' : '| Category | Current | Projected |',
    '| --- | ---: | ---: |',
    ...categories.map(
      (k) => '| ' + label(k) + ' | ' + report.subscores[k] + ' | ' + s.projectedSubscores[k] + ' |',
    ),
    '',
    zh
      ? '**模拟优化** · 已选 ' +
        s.selected.length +
        ' 项 · 预计 ' +
        s.projectedScore +
        '/100 分 · 预计节省 ' +
        bytes(s.estimatedBytesSaved) +
        ' · 预计缩短 ' +
        duration(s.estimatedTimeSavedMs)
      : '**What-If** · ' +
        s.selected.length +
        ' selected · ' +
        s.projectedScore +
        '/100 projected · ' +
        bytes(s.estimatedBytesSaved) +
        ' estimated transfer saved · ' +
        duration(s.estimatedTimeSavedMs) +
        ' estimated time saved',
    '',
    zh
      ? '模拟假设选中的问题已解决。单条请求的流量节省只取最大值，时间也只取单项最大降幅。请通过新录制验证。'
      : report.assumptions,
    '',
    zh
      ? '评分取四项平均值。配置示例请先检查再使用。已排除原始标头、查询参数和正文，分享前请检查路径。'
      : 'The score averages four categories. Review sample paths and configuration before sharing or deploying. Raw headers, queries and bodies are excluded.',
    '',
  ]
  if (!report.findings.length)
    lines.push(zh ? '已启用的规则未发现问题。' : 'No findings for the enabled rules.')
  else
    lines.push(
      zh ? '### 优先修复' : '### Fix first',
      '',
      ...report.findings
        .slice(0, 3)
        .map((f, i) => i + 1 + '. ' + f.advice.action + ' · ' + label(f.advice.priority)),
      '',
    )
  for (const f of report.findings) {
    lines.push(
      '### ' + f.title + ' · ' + label(f.severity) + ' · ' + label(f.advice.priority),
      '',
      '**' +
        impactLabel(f.impact, tr) +
        '** · ' +
        label(f.category) +
        ' −' +
        f.deduction +
        (zh ? ' 分 · 影响 ' : ' points · ') +
        f.affected.length +
        (zh ? ' 条请求' : ' affected'),
      '',
      f.explanation,
      '',
      (zh ? '**建议方案**　' : '**Action** — ') + f.recommendation,
      '',
      (s.selected.includes(f.id) ? (zh ? '[已选] ' : '[Selected] ') : '') +
        (zh ? '单项预计 · ' : 'Estimated alone · ') +
        bytes(f.estimatedBytesSaved) +
        ' · ' +
        duration(f.estimatedTimeSavedMs) +
        ' · +' +
        f.projectedScoreGain +
        (zh ? ' 分' : ' pts'),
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
      lines.push(
        '- ' +
          (f.affected.length - 5) +
          (zh ? ' 条请求请查看 JSON 报告' : ' more in the JSON report'),
      )
    lines.push('')
  }
  return lines.join('\n')
}

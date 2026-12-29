import type { HarDataset } from '../../shared/types/har'
import { rules } from './rules'
import {
  categories,
  severities,
  type Diagnostics,
  type DiagnosticRule,
  type Finding,
  type Severity,
} from './types'

export const weights: Record<Severity, number> = { critical: 32, warning: 21, info: 10 }
export const repeatPenalty = 4
export const maxPenalty = 20

/** Deductions affect only their category. Store the actual (clamped) penalty for an audit trail. */
export function diagnose(
  dataset: HarDataset,
  checks: readonly DiagnosticRule[] = rules,
): Diagnostics {
  const subscores = { network: 100, payload: 100, caching: 100, reliability: 100 }
  const findings: Finding[] = []
  const ordered = [...checks].sort(
    (a, b) => severities.indexOf(a.severity) - severities.indexOf(b.severity),
  )
  for (const rule of ordered) {
    const result = rule.evaluate(dataset)
    if (!result?.entryIds.length) continue
    const { id, title, category, severity } = rule
    const penalty =
      weights[severity] + Math.min(maxPenalty, (result.entryIds.length - 1) * repeatPenalty)
    const deduction = Math.min(subscores[category], penalty)
    subscores[category] -= deduction
    findings.push({ id, title, category, severity, deduction, ...result })
  }
  const score = Math.round(categories.reduce((n, k) => n + subscores[k], 0) / categories.length)
  return { score, subscores, findings, ruleCount: checks.length }
}

import type { HarDataset } from '../../shared/types/har'

export const categories = ['network', 'payload', 'caching', 'reliability'] as const
export const severities = ['critical', 'warning', 'info'] as const
export type Category = (typeof categories)[number]
export type Severity = (typeof severities)[number]
export interface Impact {
  value: number
  unit: 'bytes' | 'ms' | 'requests'
  label: string
}
export interface RuleResult {
  entryIds: string[]
  impact: Impact
  explanation: string
  recommendation: string
}
interface RuleMeta {
  id: string
  title: string
  category: Category
  severity: Severity
}
export interface DiagnosticRule extends RuleMeta {
  evaluate: (dataset: HarDataset) => RuleResult | null
}
export interface Finding extends RuleMeta, RuleResult {
  deduction: number
}
export interface Diagnostics {
  score: number
  subscores: Record<Category, number>
  findings: Finding[]
  ruleCount: number
}

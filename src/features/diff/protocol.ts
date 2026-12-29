import type { DatasetInfo, NormalizedEntry } from '../../shared/types/har'
import type { Comparison } from './diffEngine'

export type ComparisonInput =
  | { kind: 'batch'; slot: 0 | 1; entries: NormalizedEntry[] }
  | { kind: 'compare'; a: DatasetInfo; b: DatasetInfo; ignoreOrigin: boolean }
export type ComparisonOutput = { kind: 'result'; comparison: Comparison } | { kind: 'error' }

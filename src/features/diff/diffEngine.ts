import { regressionHint } from './regression'
import type { HarDataset, NormalizedEntry } from '../../shared/types/har'
import { diagnose } from '../diagnostics/engine'
import { matchRequests, type Match, type MatchOptions } from './matcher'

export const changeKinds = ['regressed', 'improved', 'unchanged', 'added', 'removed'] as const
export type ChangeKind = (typeof changeKinds)[number]
export interface Thresholds {
  relative: number
  ms: number
  bytes: number
}
export const defaults: Thresholds = { relative: 15, ms: 25, bytes: 10240 }

export function delta(before: number, after: number) {
  const value = after - before
  return { before, after, value, percent: before ? (value / before) * 100 : value === 0 ? 0 : null }
}
export type Delta = ReturnType<typeof delta>
function significant(value: Delta, floor: number, relative: number) {
  return (
    value.value !== 0 &&
    Math.abs(value.value) >= floor &&
    (value.percent === null || Math.abs(value.percent) >= relative)
  )
}
export function classify(time: Delta, size: Delta, t: Thresholds): ChangeKind {
  const changedTime = significant(time, t.ms, t.relative)
  const changedSize = significant(size, t.bytes, t.relative)
  if ((changedTime && time.value > 0) || (changedSize && size.value > 0)) return 'regressed'
  return changedTime || changedSize ? 'improved' : 'unchanged'
}

export function phaseDeltas(a: NormalizedEntry, b: NormalizedEntry) {
  return {
    dnsDelta: b.phases.dns - a.phases.dns,
    tcpDelta: b.phases.connect - a.phases.connect,
    tlsDelta: b.phases.ssl - a.phases.ssl,
    ttfbDelta: b.phases.wait - a.phases.wait,
    downloadDelta: b.phases.receive - a.phases.receive,
    blockedDelta: b.phases.blocked - a.phases.blocked,
    sendDelta: b.phases.send - a.phases.send,
    otherDelta: b.phases.other - a.phases.other,
  }
}

export function compareDatasets(
  a: HarDataset,
  b: HarDataset,
  options: MatchOptions = { ignoreOrigin: false },
) {
  const baseline = a.summary
  const target = b.summary
  return {
    metrics: {
      span: delta(baseline.totalSpanMs, target.totalSpanMs),
      transfer: delta(baseline.totalTransferBytes, target.totalTransferBytes),
      requests: delta(baseline.totalRequests, target.totalRequests),
      p95: delta(baseline.p95TtfbMs, target.p95TtfbMs),
      health: delta(diagnose(a).score, diagnose(b).score),
    },
    pairs: matchRequests(a.entries, b.entries, options),
  }
}
export type Comparison = ReturnType<typeof compareDatasets>

export function analyzePair(
  pair: Match,
  a: HarDataset,
  b: HarDataset,
  thresholds: Thresholds = defaults,
) {
  const before = pair.baseline === null ? undefined : a.entries[pair.baseline]
  const after = pair.target === null ? undefined : b.entries[pair.target]
  const time = delta(before?.durationMs ?? 0, after?.durationMs ?? 0)
  const size = delta(before?.transferSize ?? 0, after?.transferSize ?? 0)
  const kind: ChangeKind = !before ? 'added' : !after ? 'removed' : classify(time, size, thresholds)
  const phases = before && after ? phaseDeltas(before, after) : null
  const timeRegressed = time.value > 0 && significant(time, thresholds.ms, thresholds.relative)
  const hint =
    kind === 'regressed' && phases && before && after
      ? regressionHint(phases, timeRegressed, size.value, before.hasWait && after.hasWait)
      : null
  return {
    before,
    after,
    time,
    size,
    kind,
    confidence: pair.confidence,
    phases,
    hint,
    timeRegressed,
  }
}
export type DiffRow = ReturnType<typeof analyzePair>
export function buildRows(
  report: Comparison,
  a: HarDataset,
  b: HarDataset,
  thresholds: Thresholds,
) {
  const buckets: Record<ChangeKind, DiffRow[]> = {
    improved: [],
    unchanged: [],
    added: [],
    removed: [],
    regressed: [],
  }
  for (const pair of report.pairs) {
    const row = analyzePair(pair, a, b, thresholds)
    buckets[row.kind].push(row)
  }
  for (const bucket of [buckets.regressed, buckets.improved])
    bucket.sort(
      (a, b) =>
        Math.abs(b.time.value) - Math.abs(a.time.value) ||
        Math.abs(b.size.value) - Math.abs(a.size.value),
    )
  return {
    buckets,
    rows: [
      ...buckets.regressed,
      ...buckets.improved,
      ...buckets.added,
      ...buckets.removed,
      ...buckets.unchanged,
    ],
  }
}

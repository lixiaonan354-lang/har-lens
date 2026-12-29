import type { HarDataset, NormalizedEntry } from '../../shared/types/har'
import { advise, priorities, publicStatic, type Advice } from './advisor'
import { penaltyFor } from './engine'
import { assetLimit, firstOrigin, handshake, profiles, type Budgets } from './rules/profiles'
import { categories, type Diagnostics, type Finding } from './types'

export interface Savings {
  estimatedBytesSaved: number
  estimatedTimeSavedMs: number
  projectedScoreGain: number
}

interface Reduction {
  bit: number
  bytes: number
}
export interface Action extends Savings {
  finding: Finding
  advice: Advice
  bit: number
}
export interface Plan {
  report: Diagnostics
  actions: Action[]
  totalBytes: number
  spanMs: number
  buckets: Reduction[]
}
export interface Projection extends Savings {
  projectedScore: number
  projectedSubscores: Diagnostics['subscores']
  selected: string[]
}

function estimate(id: string, e: NormalizedEntry, budget: Budgets) {
  let bytes = 0,
    ms = 0
  const size = e.transferSize
  switch (id) {
    case 'missing-compression':
      bytes = Math.min(size, e.encodedSize) * 0.6
      break
    case 'oversized':
      bytes = Math.min(
        size * (e.resourceCategory === 'image' ? 0.45 : 0.25),
        Math.max(0, size - assetLimit(e, budget)),
      )
      break
    case 'static-caching':
      // A half-warm traffic mix. Never count a private response as a public cache hit.
      if (publicStatic(e) && e.method === 'GET') {
        bytes = size * 0.5
        ms = e.durationMs * 0.5
      }
      break
    case 'duplicate':
      bytes = size
      ms = e.durationMs
      break
    case 'high-ttfb':
      ms = Math.max(0, e.phases.wait - budget.waitMs) * 0.5
      break
    case 'overhead':
      ms = handshake(e) * 0.5
      break
    case 'render-blocking':
      ms = e.durationMs * 0.2
      break
  }
  if (!ms && bytes && size) ms = e.phases.receive * (bytes / size)
  return {
    bytes: Math.max(0, Math.min(size, Math.round(bytes))),
    ms: Math.max(0, Math.min(e.durationMs, ms)),
  }
}

/** Recompute from remaining full penalties. Adding back clamped deductions overstates gains. */
function project(report: Diagnostics, enabled: ReadonlySet<string>) {
  const projectedSubscores = { network: 100, payload: 100, caching: 100, reliability: 100 }
  for (const f of report.findings) {
    if (!enabled.has(f.id))
      projectedSubscores[f.category] = Math.max(
        0,
        projectedSubscores[f.category] - penaltyFor(f.severity, f.entryIds.length),
      )
  }
  const projectedScore = Math.round(
    categories.reduce((n, k) => n + projectedSubscores[k], 0) / categories.length,
  )
  return { projectedScore, projectedSubscores, projectedScoreGain: projectedScore - report.score }
}

function clampTime(ms: number, spanMs: number) {
  return Math.max(0, Math.min(spanMs, Math.round(ms)))
}

export function buildPlan(dataset: HarDataset, report: Diagnostics): Plan {
  const byId = new Map(dataset.entries.map((e) => [e.id, e]))
  const primary = firstOrigin(dataset)
  const { totalTransferBytes: totalBytes, totalSpanMs: spanMs } = dataset.summary
  const byRequest = new Map<string, Reduction[]>()
  const actions = report.findings.map((finding, index) => {
    const bit = 1 << index
    const rows: NormalizedEntry[] = []
    let bytes = 0,
      ms = 0
    for (const id of finding.entryIds) {
      const e = byId.get(id)
      if (!e) continue
      rows.push(e)
      const saving = estimate(finding.id, e, profiles[report.sensitivity])
      bytes += saving.bytes
      ms = Math.max(ms, saving.ms)
      if (saving.bytes > 0) {
        const list = byRequest.get(id) ?? []
        list.push({ bit, bytes: saving.bytes })
        byRequest.set(id, list)
      }
    }
    return {
      finding,
      advice: advise(finding, rows, primary),
      bit,
      estimatedBytesSaved: Math.min(bytes, totalBytes),
      estimatedTimeSavedMs: clampTime(ms, spanMs),
      projectedScoreGain: project(report, new Set([finding.id])).projectedScoreGain,
    }
  })
  actions.sort(
    (a, b) =>
      priorities.indexOf(a.advice.priority) - priorities.indexOf(b.advice.priority) ||
      b.estimatedBytesSaved - a.estimatedBytesSaved ||
      b.estimatedTimeSavedMs - a.estimatedTimeSavedMs ||
      b.projectedScoreGain - a.projectedScoreGain,
  )
  // Compress overlapping byte ranges once. For estimates of 60 and 50 bytes,
  // either action covers the first 50 and only the larger one covers the last 10.
  const coverage = new Map<number, number>()
  for (const options of byRequest.values()) {
    options.sort((a, b) => b.bytes - a.bytes)
    let mask = 0
    for (const [i, option] of options.entries()) {
      mask |= option.bit
      const amount = option.bytes - (options[i + 1]?.bytes ?? 0)
      if (amount) coverage.set(mask, (coverage.get(mask) ?? 0) + amount)
    }
  }
  const buckets = Array.from(coverage, ([bit, bytes]) => ({ bit, bytes }))
  return { report, actions, totalBytes, spanMs, buckets }
}

/** The eight-rule catalog needs eight bits. Work per toggle is independent of HAR size. */
export function simulate(plan: Plan, enabled: ReadonlySet<string>): Projection {
  let mask = 0,
    ms = 0
  const selected: string[] = []
  for (const action of plan.actions) {
    if (!enabled.has(action.finding.id)) continue
    mask |= action.bit
    selected.push(action.finding.id)
    ms = Math.max(ms, action.estimatedTimeSavedMs)
  }
  let bytes = 0
  for (const bucket of plan.buckets) {
    if (bucket.bit & mask) bytes += bucket.bytes
  }
  return {
    ...project(plan.report, enabled),
    selected,
    estimatedBytesSaved: Math.min(bytes, plan.totalBytes),
    estimatedTimeSavedMs: clampTime(ms, plan.spanMs),
  }
}

export function quickWins(plan: Plan) {
  return plan.actions.filter((a) => a.advice.priority === 'Quick Win').map((a) => a.finding.id)
}

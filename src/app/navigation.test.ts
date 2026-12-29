import { describe, expect, it } from 'vitest'
import { tabs } from './navigation'
import { restoreTabs } from './useTabOrder'
import { resolveSlide } from './useSidebar'
import { summaries } from '../features/demo/metadata'

describe('workspace navigation', () => {
  it('follows swipes by distance, ignores jitter and respects the final flick', () => {
    expect(resolveSlide(false, 10, 1, 310)).toBe(false)
    expect(resolveSlide(false, 38, 0.8, 310)).toBe(true)
    expect(resolveSlide(false, 230, 0.1, 310)).toBe(true)
    expect(resolveSlide(true, -47, -0.7, 310)).toBe(false)
    expect(resolveSlide(true, -50, -0.2, 310)).toBe(true)
    expect(resolveSlide(true, -230, 0, 310)).toBe(false)
  })
  it('requires a complete permutation before restoring saved tabs', () => {
    for (const broken of [
      null,
      '',
      'overview,waterfall',
      'overview,overview,diagnostics,diff',
      'other,waterfall,overview,diagnostics,diff',
    ]) {
      expect(restoreTabs(broken)).toEqual(tabs)
    }
    expect(restoreTabs('diagnostics,diff,overview,waterfall').map((t) => t.id)).toEqual([
      'diagnostics',
      'diff',
      'overview',
      'waterfall',
    ])
  })
  it('keeps preview rows distinct, within the selected time range and linked to a request', () => {
    for (const sample of Object.values(summaries)) {
      expect(sample.rows).toHaveLength(6)
      expect(new Set(sample.rows.map((e) => e.id)).size).toBe(6)
      for (const row of sample.rows) {
        expect(row.start + row.duration).toBeLessThanOrEqual(sample.totalSpanMs)
        expect(row.phases.reduce((a, b) => a + b, 0)).toBeCloseTo(row.duration)
      }
    }
  })
})

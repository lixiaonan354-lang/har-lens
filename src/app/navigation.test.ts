import { describe, expect, it } from 'vitest'
import { tabs } from './navigation'
import { restoreTabs } from './useTabOrder'
import { releaseVelocity, resolveSlide, settleDuration } from './sidebarMotion'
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
  it('keeps a quick flick through a tiny reversal, but forgets it after a pause', () => {
    const trail = [
      { x: 24, time: 0 },
      { x: 47, time: 17 },
      { x: 67, time: 32 },
      { x: 64, time: 36 },
    ]
    const quick = releaseVelocity(trail, { x: 64, time: 40 })
    const paused = releaseVelocity(trail, { x: 64, time: 160 })
    expect(quick).toBeCloseTo(1)
    expect(paused).toBe(0)
    expect(resolveSlide(false, 40, quick, 304)).toBe(true)
    expect(resolveSlide(false, 40, paused, 304)).toBe(false)
  })
  it('reads the final change of direction, including the lift-off point', () => {
    const trail = [
      { x: 30, time: 0 },
      { x: 235, time: 35 },
      { x: 215, time: 47 },
    ]
    const reverse = releaseVelocity(trail, { x: 190, time: 65 })
    expect(reverse).toBeCloseTo(-1.5)
    expect(resolveSlide(false, 160, reverse, 304)).toBe(false)
    expect(resolveSlide(true, -160, -reverse, 304)).toBe(true)
    expect(releaseVelocity([{ x: 160, time: 1 }], { x: 166, time: 1 })).toBe(0)
  })
  it('settles faster near the stop and caps the effect of high speeds', () => {
    expect(settleDuration(0.12, 0)).toBeLessThan(settleDuration(0.7, 0))
    expect(settleDuration(0.7, -1)).toBeLessThan(settleDuration(0.7, 0))
    expect(settleDuration(0.7, -1)).toBe(settleDuration(0.7, 1))
    expect(settleDuration(0.4, 90)).toBe(settleDuration(0.4, 2))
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

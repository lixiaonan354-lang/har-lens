import { describe, expect, it } from 'vitest'
import { normalizeEntry } from '../parser/normalize'
import { overviewHighlights } from './highlights'

const template = normalizeEntry({ request: { url: 'https://example.test/' } }, '1', 0)!

function entries(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    ...template,
    id: String(i + 1),
    durationMs: ((i * 83) % 137) / 2,
    transferSize: (i * 757) % 97,
    encodedSize: 1024 + i,
  }))
}

describe('overview highlights', () => {
  it.each([0, 1, 4, 5, 6, 27, 10000])('matches both stable sorts for %i rows', (size) => {
    const rows = Object.freeze(entries(size))
    const result = overviewHighlights(rows)
    expect(result.slowest).toEqual(
      [...rows].sort((a, b) => b.durationMs - a.durationMs).slice(0, 5),
    )
    expect(result.largest).toEqual(
      [...rows].sort((a, b) => b.transferSize - a.transferSize).slice(0, 5),
    )
    expect(result.encodedBytes).toBe(rows.reduce((sum, row) => sum + row.encodedSize, 0))
  })

  it('prefers earlier ties at the boundary, even if a later request takes first place', () => {
    const rows = entries(8).map((row) => ({ ...row, durationMs: 0, transferSize: 0 }))
    const late = { ...template, id: 'late', durationMs: 88 }
    const { slowest, largest } = overviewHighlights([...rows, late])
    expect(slowest.map((row) => row.id)).toEqual(['late', '1', '2', '3', '4'])
    expect(largest.map((row) => row.id)).toEqual(['1', '2', '3', '4', '5'])
  })
})

import { describe, expect, it } from 'vitest'
import { normalizeEntry } from '../parser/normalize'
import { safeCurl } from './curl'
import {
  clampWindow,
  hitTest,
  nextSort,
  project,
  rowHeight,
  sortEntries,
  ticksFor,
  visibleSlice,
  zoom,
} from './timeline'

const sample = (name: string, wait: number, status: number = 200) =>
  normalizeEntry(
    {
      request: {
        url: 'https://example.test/' + name,
        method: 'GET',
        headers: [
          { name: 'Accept', value: "application/json; ext='quoted'" },
          { name: 'Cookie', value: 'do-not-copy' },
          { name: 'Authorization', value: 'do-not-copy' },
          { name: 'Accept-Language', value: 'en\r\nX-Extra: unsafe' },
        ],
      },
      response: { status },
      timings: { dns: 10, connect: 80, ssl: 42, wait, receive: 5 },
    },
    name,
    200,
  )!
const rows = [sample('file2.js', 90), sample('file11.js', 45), sample('asset', 8, 404)]

describe('timeline coordinates', () => {
  it('preserves submillisecond precision, including times outside the viewport', () => {
    const window = { start: 100, end: 400 }
    expect(project(154.5, window, 600)).toBe(109)
    expect(project(70, window, 600)).toBe(-60)
    expect(ticksFor(window, 560)).toEqual([100, 150, 200, 250, 300, 350])
  })
  it('clamps drag and wheel zoom at both edges while retaining an anchor', () => {
    expect(clampWindow(800, 100, 500)).toEqual({ start: 0, end: 500 })
    expect(clampWindow(400, 600, 500)).toEqual({ start: 300, end: 500 })
    expect(clampWindow(80, 80, 100)).toEqual({ start: 80, end: 81 })
    expect(zoom({ start: 120, end: 320 }, 0.5, 500, 0.25)).toEqual({ start: 145, end: 245 })
    expect(zoom({ start: 0, end: 100 }, 2, 500, 0)).toEqual({ start: 0, end: 200 })
  })
  it('maps hits to the same row and phase after a scroll and zoom', () => {
    const window = { start: 200, end: 450 }
    expect(hitTest(rows, rowHeight, 0, 20, 500, window)).toEqual({ index: 1, key: 'dns' })
    expect(hitTest(rows, rowHeight, 20, 20, 500, window)).toEqual({ index: 1, key: 'connect' })
    expect(hitTest(rows, 0, 150, 20, 500, window)).toEqual({ index: 0, key: 'ssl' })
    expect(hitTest(rows, 0, 181, 20, 500, window)).toEqual({ index: 0, key: 'wait' })
    expect(hitTest(rows, 0, 181, 0, 500, window)).toBeNull()
    expect(hitTest(rows, 0, 499, 20, 500, window)).toBeNull()
    expect(hitTest(rows, 0, 90, 240, 500, window)).toBeNull()
  })
  it('keeps a fixed canvas height at the top, middle, and bottom of 10k rows', () => {
    const initial = visibleSlice(0, 480, 10000)
    for (const top of [0, 319, 320, 235780, 10000 * rowHeight - 480]) {
      const { start, end } = visibleSlice(top, 480, 10000)
      expect(start * rowHeight).toBeLessThanOrEqual(top)
      expect(end * rowHeight).toBeGreaterThanOrEqual(top + 480)
      expect(end - start).toBeLessThanOrEqual(36)
      expect(end - start).toBe(initial.end - initial.start)
      expect(end).toBeLessThanOrEqual(10000)
    }
  })
  it('covers fractional scroll positions and keeps a bounded window when filters shrink the table', () => {
    for (const length of [0, 1, 8, 23, 10000]) {
      for (const height of [41.5, 369, 540.25, 1024]) {
        const endOfList = Math.max(0, rowHeight * length - height)
        for (const scroll of [0, 8 * rowHeight - 0.5, endOfList * 0.65, endOfList, 440000]) {
          const slice = visibleSlice(scroll, height, length)
          const position = Math.min(endOfList, scroll)
          expect(slice.start).toBeGreaterThanOrEqual(0)
          expect(slice.start * rowHeight).toBeLessThanOrEqual(position)
          expect(slice.end * rowHeight).toBeGreaterThanOrEqual(
            Math.min(position + height, rowHeight * length),
          )
          expect(slice.end).toBeLessThanOrEqual(length)
          expect(slice.end - slice.start).toBeLessThanOrEqual(Math.ceil(height / rowHeight) + 24)
        }
      }
    }
  })
})

it('sorts stably, with numeric filename ordering and secondary sort criteria', () => {
  const byName = sortEntries(rows, nextSort([], 'name'))
  expect(byName.map((e) => e.id)).toEqual(['asset', 'file2.js', 'file11.js'])
  const rules = nextSort(nextSort([], 'status'), 'wait', true)
  expect(sortEntries(rows, rules).map((e) => e.phases.wait)).toEqual([90, 45, 8])
  expect(sortEntries(rows, nextSort(rules, 'wait', true)).map((e) => e.phases.wait)).toEqual([
    45, 90, 8,
  ])
  expect(rows[0]?.id).toBe('file2.js')
})
it('never copies secrets, unsafe headers, malformed methods or shell quotes verbatim', () => {
  const e = sample('products?token=do-not-copy&sort=asc', 22)
  const curl = safeCurl(e)!
  expect(curl).not.toMatch(/Cookie|Authorization|do-not-copy|unsafe/)
  expect(curl).toContain('token=%5Bredacted%5D&sort=asc')
  expect(curl).toContain("'\\''quoted'\\''")
  expect(safeCurl({ ...e, method: 'NOT VALID' })).toBeNull()
  expect(safeCurl({ ...e, url: 'data:text/plain,hello' })).toBeNull()
})

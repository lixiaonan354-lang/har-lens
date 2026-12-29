import { expect, it } from 'vitest'
import { defaults, filterCount, filterEntries } from './filters'
import { normalizeEntry } from '../../features/parser/normalize'
import { activity, slots } from '../../features/dashboard/activity'

const entries = [
  'https://cdn.example/main.js',
  'https://cdn.example/next.js',
  'https://img.example/a.png',
].map((url, i) =>
  normalizeEntry(
    {
      request: { url },
      response: { status: i === 0 ? 403 : 200 },
      time: i + 10,
    },
    String(i),
    i,
  )!,
)
it('shares unchanged array identity without filters', () => {
  expect(filterEntries(entries, defaults)).toBe(entries)
  expect(filterCount(defaults)).toBe(0)
})
it('uses AND across dimensions, OR inside a category, and handles an empty diagnostic selection', () => {
  const filters = {
    ...defaults,
    domain: 'cdn.example',
    minDurationMs: 11,
    statusGroups: [2, 4],
    search: 'NEXT',
    onlyEntryIds: ['0', '1'],
  }
  expect(filterCount(filters)).toBe(6)
  expect(filterEntries(entries, { ...filters, categories: ['script', 'font'] })).toEqual([
    entries[1],
  ])
  expect(filterEntries(entries, { ...defaults, onlyEntryIds: [] })).toEqual([])
  expect(filterEntries(entries, { ...defaults, search: 'no match' })).toEqual([])
})
it('counts an interval exactly once even when a bar ends on its boundary', () => {
  const values = activity(entries, slots)
  expect(values.slice(0, 3)).toEqual([1, 2, 3])
  expect(values[9]).toBe(3)
  expect(values[10]).toBe(2)
  expect(values[14]).toBe(0)
})

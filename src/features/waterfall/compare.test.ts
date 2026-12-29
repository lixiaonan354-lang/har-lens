import { describe, expect, it } from 'vitest'
import { useWorkspace } from '../../app/store/workspace'
import { translators } from '../../i18n/locale'
import { normalizeEntry } from '../parser/normalize'
import { compareRequests, comparisonText, difference, suggestions } from './compare'

const entry = (id: number, path = 'items', wait = 10, receive = 9) =>
  normalizeEntry(
    {
      timings: { wait, receive },
      request: {
        url: 'https://test.example/' + path + '?token=hidden-' + id + '&page=' + id,
        headers: [{ name: 'Authorization', value: 'secret-value' }],
      },
      response: { _transferSize: 1024 * id, status: 200 },
    },
    String(id),
    id * 30,
  )!

describe('request comparison', () => {
  it('uses B minus A, even when the largest phase change opposes the total', () => {
    const a = entry(1, 'a', 300, 60)
    const b = { ...entry(2, 'b', 10, 260), durationMs: 370 }
    b.phases = { ...b.phases, dns: 100, total: 370 }
    const forward = compareRequests(a, b)
    expect(forward.total).toEqual({ a: 360, b: 370, delta: 10 })
    expect(forward.transfer.delta).toBe(1024)
    expect(forward.phases).toHaveLength(8)
    expect(forward.largest).toEqual({ key: 'wait', a: 300, b: 10, delta: -290 })
    const reverse = compareRequests(b, a)
    expect(reverse.largest?.delta).toBe(290)
    expect(reverse.total.delta).toBe(-10)
    expect(reverse.transfer.delta).toBe(-1024)
    expect(difference(reverse.total.delta)).toBe('−10 ms')
    expect(difference(0.001)).toBe('+<0.01 ms')
  })
  it('keeps zero, equal and absent timings distinct without a fabricated speedup', () => {
    const zero = entry(1, 'a', 0, 0)
    const blank = entry(2, 'b', -1, 0)
    const observed = entry(3, 'c', -1, 45)
    expect(compareRequests(zero, zero).total.delta).toBe(0)
    expect(compareRequests(zero, zero).largest).toBeNull()
    expect(compareRequests(blank, zero).total).toEqual({ a: null, b: 0, delta: null })
    expect(compareRequests(blank, observed).largest).toBeNull()
    const result = compareRequests(zero, observed)
    expect(result.total.delta).toBe(45)
    expect(result.phases.find((row) => row.key === 'wait')).toMatchObject({
      a: 0,
      b: null,
      delta: null,
    })
    expect(result.largest?.key).toBe('receive')
    expect(comparisonText(result, translators.en)).toContain('TTFB\t0 ms\t—\t—')
    expect(difference(null)).toBe('—')
    expect(difference(0)).toBe('0 ms')
    expect(compareRequests(entry(1, 'f', 0.1, 0.2), entry(2, 'f', 0.3, 0)).total.delta).toBe(0)
  })
  it('copies localized numeric evidence without request identifiers or arbitrary text', () => {
    const a = entry(1, 'private/customer')
    const b = entry(2, 'confidential', 30)
    expect(a.privateFields).toBeDefined()
    const result = compareRequests(a, b)
    const zh = comparisonText(result, translators['zh-CN'])
    expect(zh).toContain('请求对比')
    expect(zh).toContain('传输量\t1 KB\t2 KB\t+1 KB')
    expect(zh).toContain('TTFB\t10 ms\t30 ms\t+20 ms')
    expect(zh.split('\n')).toHaveLength(12)
    expect(zh + JSON.stringify(result)).not.toMatch(
      /customer|secret|example|token|hidden|private|confidential|https|page=/,
    )
  })
  it('ranks repeated paths first, keeps stable IDs and ignores query and header values', () => {
    const pinned = entry(1)
    const rows = [
      pinned,
      ...Array.from({ length: 15 }, (_, i) => entry(i + 2, 'article/' + i)),
      entry(17),
    ]
    const matches = suggestions(rows, pinned, '')
    expect(matches).toHaveLength(6)
    expect(matches[0]?.id).toBe('17')
    expect(matches).not.toContain(pinned)
    expect(suggestions(rows, pinned, 'TEST.Example/Article/')).toHaveLength(6)
    expect(suggestions(rows, pinned, ' #12 ')[0]?.id).toBe('12')
    expect(suggestions(rows, pinned, '#1')).toHaveLength(0)
    expect(suggestions(rows, pinned, 'hidden')).toEqual([])
    expect(suggestions(rows, pinned, 'secret-value')).toEqual([])
  })
  it('resets both IDs when the list or workspace is replaced', () => {
    const state = useWorkspace.getState()
    for (const leave of [
      () => state.inspect(null),
      () => state.updateFilters({ search: 'a' }),
      state.clearFilters,
      () => state.isolate(['1']),
      () => state.navigate('overview'),
      () => state.setPair(null, null),
      state.close,
    ]) {
      state.inspect('2', '1')
      expect(useWorkspace.getState()).toMatchObject({ selectedEntryId: '2', pinnedEntryId: '1' })
      leave()
      expect(useWorkspace.getState()).toMatchObject({ selectedEntryId: null, pinnedEntryId: null })
    }
  })
})

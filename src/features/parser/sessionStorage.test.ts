import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { afterEach, expect, it, vi } from 'vitest'
import { parseArchive } from './parse'
import {
  clearSessions,
  deleteSession,
  listSessions,
  persistSession,
  readSession,
} from './sessionStorage'

afterEach(() => vi.unstubAllGlobals())
const example = () =>
  parseArchive(
    JSON.stringify({
      log: {
        entries: [
          {
            request: {
              url: 'https://example.test/?session=sensitive',
              headers: [{ name: 'Cookie', value: 'sensitive' }],
            },
            response: { headers: [{ name: 'set-cookie', value: 'sensitive' }] },
          },
        ],
      },
    }),
    'test.har',
  )

it('only persists masked snapshots, with a bounded list and explicit deletion', async () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  const sample = await example()
  expect(sample.entries[0]?.privateFields).toBeDefined()
  for (let i = 1; i <= 6; i++)
    expect(await persistSession({ ...sample, id: String(i), createdAt: i })).toBe(true)
  expect((await listSessions()).map((row) => row.id)).toEqual(['6', '5', '4', '3', '2'])
  const snapshot = await readSession('6')
  expect(snapshot?.snapshot).toBe(true)
  expect(JSON.stringify(snapshot)).not.toContain('sensitive')
  expect(snapshot?.entries[0]?.protectedCount).toBe(3)
  expect(await readSession('1')).toBeUndefined()
  expect(await deleteSession('6')).toBe(true)
  expect(await readSession('6')).toBeUndefined()
  expect(await clearSessions()).toBe(true)
  expect(await listSessions()).toEqual([])
})

it('returns a usable fallback when the browser disables storage', async () => {
  vi.stubGlobal('indexedDB', {
    open() {
      throw new DOMException('Storage full', 'QuotaExceededError')
    },
  })
  expect(await persistSession(await example())).toBe(false)
  expect(await readSession('no-access')).toBeUndefined()
  expect(await listSessions()).toEqual([])
  expect(await clearSessions()).toBe(false)
})

it('rolls back both stores and preserves prior history if the metadata write runs out of space', async () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  const item = await example()
  expect(await persistSession(item)).toBe(true)
  const put = IDBObjectStore.prototype.put
  const writes = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    value: unknown,
  ) {
    if (this.name === 'metadata') throw new DOMException('Quota reached', 'QuotaExceededError')
    return put.call(this, value)
  })
  expect(await persistSession({ ...item, id: 'interrupted' })).toBe(false)
  expect(writes).toHaveBeenCalledTimes(2)
  writes.mockRestore()
  expect(await readSession('interrupted')).toBeUndefined()
  expect((await listSessions()).map((row) => row.id)).toEqual([item.id])
  expect((await readSession(item.id))?.entries).toHaveLength(1)
})

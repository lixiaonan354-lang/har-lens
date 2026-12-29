import type { HarDataset, SessionInfo } from '../../shared/types/har'

const limit = 5
const databaseName = 'har-lens-v1'
const stores = ['metadata', 'datasets']

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let blocked = false
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      db.createObjectStore('metadata', { keyPath: 'id' }).createIndex('newest', 'createdAt')
      db.createObjectStore('datasets', { keyPath: 'id' })
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => {
      blocked = true
      reject(new Error('Session storage is blocked'))
    }
    request.onsuccess = () => {
      const db = request.result
      if (blocked) return db.close()
      db.onversionchange = () => db.close()
      resolve(db)
    }
  })
}

async function transaction<T>(
  mode: IDBTransactionMode,
  fallback: T,
  run: (meta: IDBObjectStore, data: IDBObjectStore) => () => T,
): Promise<T> {
  let db: IDBDatabase | undefined
  try {
    db = await open()
    const tx = db.transaction(stores, mode)
    return await new Promise<T>((resolve, reject) => {
      tx.onabort = () => reject(tx.error)
      tx.onerror = () => reject(tx.error)
      try {
        const result = run(tx.objectStore('metadata'), tx.objectStore('datasets'))
        tx.oncomplete = () => resolve(result())
      } catch (error) {
        tx.abort()
        reject(error)
      }
    })
  } catch {
    return fallback
  } finally {
    db?.close()
  }
}

export function persistSession(dataset: HarDataset) {
  return transaction('readwrite', false, (meta, data) => {
    const { id, name, createdAt, entries, summary } = dataset
    const clean = entries.map((e) => {
      if (!e.privateFields) return e
      const copy = { ...e }
      delete copy.privateFields
      return copy
    })
    data.put({ id, name, createdAt, summary, entries: clean, snapshot: true } satisfies HarDataset)
    meta.put({ id, name, createdAt, count: entries.length } satisfies SessionInfo)
    const cursor = meta.index('newest').openCursor(null, 'prev')
    let seen = 0
    cursor.onsuccess = () => {
      const row = cursor.result
      if (!row) return
      if (++seen > limit) {
        data.delete(row.primaryKey)
        row.delete()
      }
      row.continue()
    }
    return () => true
  })
}

export function listSessions() {
  return transaction<SessionInfo[]>('readonly', [], (meta) => {
    const request = meta.index('newest').getAll() as IDBRequest<SessionInfo[]>
    return () => request.result.reverse()
  })
}

export function readSession(id: string) {
  return transaction<HarDataset | undefined>('readonly', undefined, (_, data) => {
    const request = data.get(id) as IDBRequest<HarDataset | undefined>
    return () => request.result
  })
}

export function deleteSession(id: string) {
  return transaction('readwrite', false, (meta, data) => {
    data.delete(id)
    meta.delete(id)
    return () => true
  })
}
export function clearSessions() {
  return transaction('readwrite', false, (meta, data) => {
    data.clear()
    meta.clear()
    return () => true
  })
}

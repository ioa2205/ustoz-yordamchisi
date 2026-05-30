/**
 * Persists the last server-acknowledged audio `sequence` per session so that,
 * after a reload or reconnect, the client can resume emitting from
 * `lastAcked + 1` instead of restarting at zero (which would duplicate audio).
 *
 * IndexedDB is the durable store (survives reloads); an in-memory map is the
 * fallback when IndexedDB is unavailable (SSR, private mode, tests).
 */

const DB_NAME = 'ustoz-scribe'
const STORE_NAME = 'sequences'
const memory = new Map<string, number>()

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined'
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function getLastAckedSequence(sessionId: string): Promise<number | null> {
  if (!hasIndexedDb()) return memory.get(sessionId) ?? null
  try {
    const db = await openDb()
    return await new Promise<number | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(sessionId)
      req.onsuccess = () => resolve(typeof req.result === 'number' ? req.result : null)
      req.onerror = () => resolve(memory.get(sessionId) ?? null)
    })
  } catch {
    return memory.get(sessionId) ?? null
  }
}

export async function setLastAckedSequence(sessionId: string, sequence: number): Promise<void> {
  memory.set(sessionId, sequence)
  if (!hasIndexedDb()) return
  try {
    const db = await openDb()
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(sequence, sessionId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    })
  } catch {
    // memory copy already updated
  }
}

export async function clearSequence(sessionId: string): Promise<void> {
  memory.delete(sessionId)
  if (!hasIndexedDb()) return
  try {
    const db = await openDb()
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(sessionId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    })
  } catch {
    // memory copy already cleared
  }
}

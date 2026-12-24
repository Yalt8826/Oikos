import type { Op, Street } from './ops'
import type { Pomodoro } from './pomodoro'

/** A change not saved on the server yet. */
export type Queued = {
  /** Sorts in the order the changes were made. */
  key: string
  op: Op
  /** What it is about, in words, for when it is refused and its row is gone. */
  about: string
  /** Not sent before this time, so it can still be taken back. */
  holdUntil?: number
  /** Why the server said no. Kept until it is tried again or discarded. */
  refused?: string
  /** How often it was refused, counting earlier tries. */
  refusals?: number
}

export type Kept = {
  token: string | null
  street: Street | null
  /** The rounds that go on, or their end at home. Only this device knows of them. */
  pomodoro: Pomodoro | null
}

export interface Storage {
  load(): Promise<{ kept: Kept; queue: Queued[] }>
  keep(kept: Kept): Promise<void>
  /** Resolves once the change is safely stored. */
  put(item: Queued): Promise<void>
  /** Both or neither: a round that ends, and the plan that moves on to its break. */
  putAll(items: readonly Queued[], kept: Kept): Promise<void>
  drop(key: string): Promise<void>
  clear(): Promise<void>
}

/** The app's own copy. Queued changes are separate records, so two open tabs never undo each other's. */
export function deviceStorage(name = 'oikos'): Storage {
  let opening: Promise<IDBDatabase> | undefined
  const open = () => (opening ??= openDatabase(name))

  async function run(mode: IDBTransactionMode, work: (tx: IDBTransaction) => IDBRequest[]): Promise<unknown[]> {
    const db = await open()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['kept', 'queue'], mode)
      const requests = work(tx)
      tx.oncomplete = () => resolve(requests.map(({ result }) => result as unknown))
      tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('The device could not store this.'))
    })
  }

  return {
    async load() {
      const [kept, queue] = await run('readonly', (tx) => [
        tx.objectStore('kept').get('kept'),
        tx.objectStore('queue').getAll(),
      ])
      return {
        kept: { token: null, street: null, pomodoro: null, ...(kept as Kept | undefined) },
        queue: queue as Queued[],
      }
    },
    keep: async (kept) => void (await run('readwrite', (tx) => [tx.objectStore('kept').put(kept, 'kept')])),
    put: async (item) => void (await run('readwrite', (tx) => [tx.objectStore('queue').put(item)])),
    putAll: async (items, kept) =>
      void (await run('readwrite', (tx) => [
        tx.objectStore('kept').put(kept, 'kept'),
        ...items.map((item) => tx.objectStore('queue').put(item)),
      ])),
    drop: async (key) => void (await run('readwrite', (tx) => [tx.objectStore('queue').delete(key)])),
    clear: async () =>
      void (await run('readwrite', (tx) => [tx.objectStore('kept').clear(), tx.objectStore('queue').clear()])),
  }
}

function openDatabase(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('kept')
      request.result.createObjectStore('queue', { keyPath: 'key' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('The device storage could not be opened.'))
  })
}

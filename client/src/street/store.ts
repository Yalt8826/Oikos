import type { PastDay } from './calendar'
import { addDays, type Day } from './days'
import { apply, EMPTY, request, type Meal, type Op, type Street } from './ops'
import type { Pomodoro } from './pomodoro'
import { Refused, SignedOut, Unreachable, type Ask, type AskFile } from './server'
import type { Kept, Queued, Storage } from './storage'

/** How long a delete waits before it is sent, so "Undo" only has to drop it. */
export const UNDO_MS = 8_000
/** How long after a failed question for news the next one is asked. */
export const ASK_AGAIN_MS = 5_000
const NOTHING: Kept = { token: null, street: null, pomodoro: null }
const RETRY_MS = [2_000, 5_000, 15_000, 30_000, 60_000]

export type View = {
  phase: 'opening' | 'signed-out' | 'ready'
  /** The server's data with every waiting change on top. */
  street: Street
  /** False until the server's data has arrived once. */
  loaded: boolean
  /** Whether the server's data was fetched since the app was started or the connection returned. */
  fresh: boolean
  queue: readonly Queued[]
  /** Days of more than two weeks ago that the calendar was turned back to. Not kept on the device. */
  past: ReadonlyMap<Day, PastDay>
  /** The rounds that go on, on this device. */
  pomodoro: Pomodoro | null
  /** When the connection was lost; null while it works. */
  lostSince: Date | null
}

type Options = {
  storage: Storage
  ask: Ask
  askFile?: AskFile
  /** Asks for news. The server takes its time to answer, so this has more patience than `ask`. */
  askNews?: Ask
  /** The phone app keeps a token. A browser has a cookie, so there is none to keep. */
  keep: 'token' | 'cookie'
  now?: () => number
}

/**
 * The app's copy of the data and the changes still to be sent. Screens read `view` and call
 * `change`; they never wait for the server.
 */
export class Store {
  view: View = {
    phase: 'opening',
    street: EMPTY,
    loaded: false,
    fresh: false,
    queue: [],
    past: new Map(),
    pomodoro: null,
    lostSince: null,
  }

  private kept: Kept = NOTHING
  private queue: Queued[] = []
  /** Meals of days that were opened though the server only sends their sums. Not kept on the device. */
  private older: readonly Meal[] = []
  private readonly listeners = new Set<() => void>()
  private readonly now: () => number
  private syncing: Promise<void> | null = null
  private wanted = false
  private failures = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private made = 0
  private fetched = false
  /** The newest change the server told of. */
  private heard: number | null = null
  /** Goes up at every sign-in and sign-out, so an answer that comes too late is ignored. */
  private session = 0

  constructor(private readonly options: Options) {
    this.now = options.now ?? (() => Date.now())
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
  getView = () => this.view
  /** The key to the server, where the app keeps one. */
  get token() {
    return this.kept.token
  }

  /** Shows what the device has, then catches up with the server. */
  async open() {
    const { kept, queue } = await this.options.storage.load()
    // What an older version of the app kept has no place yet for what came later.
    this.kept = { ...kept, street: kept.street && { ...EMPTY, ...kept.street } }
    this.queue = queue
    const known = this.options.keep === 'token' ? kept.token !== null : kept.street !== null
    if (known) this.show({ phase: 'ready' })
    else if (this.options.keep === 'token') this.show({ phase: 'signed-out' })
    // A browser may still have its cookie, though nothing was kept here.
    if (known || this.options.keep === 'cookie') await this.sync()
  }

  /** Makes a change: shown at once, stored on the device, sent when possible. */
  async change(op: Op, about: string, holdMs = 0): Promise<string> {
    const item: Queued = { key: this.nextKey(), op, about }
    if (holdMs) item.holdUntil = this.now() + holdMs
    this.queue.push(item)
    this.show()
    try {
      await this.options.storage.put(item)
    } finally {
      void this.sync()
    }
    return item.key
  }

  /** Rounds begin, go on or end, together with the changes that belong to that. */
  async turn(pomodoro: Pomodoro | null, ops: readonly Op[], about: string) {
    const items = ops.map((op): Queued => ({ key: this.nextKey(), op, about }))
    this.queue.push(...items)
    this.kept = { ...this.kept, pomodoro }
    this.show()
    try {
      await this.options.storage.putAll(items, this.kept)
    } finally {
      if (items.length > 0) void this.sync()
    }
  }

  /** Something the server knows already, before it is fetched. */
  async learn(op: Op) {
    if (!this.kept.street) return
    this.kept = { ...this.kept, street: apply(this.kept.street, op) }
    this.show()
    await this.options.storage.keep(this.kept)
  }

  /** Takes back a change that has not been sent, or gives up one that was refused. */
  async drop(key: string) {
    this.queue = this.queue.filter((item) => item.key !== key)
    this.show()
    await this.options.storage.drop(key)
  }

  async retry(key: string) {
    const item = this.queue.find((queued) => queued.key === key)
    if (!item) return
    const { refused: _, ...waiting } = item
    this.replace(waiting)
    await this.sync()
  }

  file(path: string): Promise<Blob> {
    const { askFile } = this.options
    return askFile ? askFile(path, this.kept.token) : Promise.reject(new Unreachable('No connection'))
  }

  /** Fetches the meals of a day of which the server's data only has the sums. */
  async openDay(day: Day) {
    const session = this.session
    const { meals } = (await this.ask('GET', `/summary?day=${day}`)) as { meals: readonly Meal[] }
    if (session !== this.session) return
    this.older = [...this.older.filter((meal) => meal.day !== day), ...meals]
    this.show()
  }

  /** Fetches what was done from one day to another, of which the server's data only has the last weeks. */
  async openPast(first: Day, last: Day) {
    const session = this.session
    const found = (await this.ask('GET', `/past?first=${first}&last=${last}`)) as PastDay
    if (session !== this.session) return
    const past = new Map(this.view.past)
    for (let day = first; day <= last; day = addDays(day, 1)) {
      const isThen = (row: { day: Day }) => row.day === day
      past.set(day, { done: found.done.filter(isThen), sessions: found.sessions.filter(isThen) })
    }
    this.show({ past })
  }

  /** Takes back an agent's change. Not queued: only the server can say whether it still may be. */
  async undo(change: string) {
    await this.sync() // what waits here was made before this, so it goes first
    if (this.view.lostSince) throw new Unreachable('No connection')
    try {
      await this.ask('POST', `/changes/${change}/undo`)
    } finally {
      await this.sync()
    }
  }

  async signIn(name: string, password: string) {
    const { ask, keep, storage } = this.options
    const answer = (await ask('POST', '/auth/login', null, { name, password, keep })) as { token?: string }
    this.session++
    this.kept = { ...this.kept, token: answer.token ?? null }
    await storage.keep(this.kept)
    this.show({ phase: 'ready' })
    await this.sync()
  }

  /** Forgets everything on this device, sent or not. */
  async signOut() {
    const { token } = this.kept
    clearTimeout(this.timer)
    this.session++
    this.kept = NOTHING
    this.queue = []
    this.older = []
    this.show({ phase: 'signed-out', lostSince: null, past: new Map() })
    await this.options.storage.clear()
    await this.options.ask('POST', '/auth/logout', token).catch(() => undefined) // offline: it runs out by itself
  }

  /**
   * Sends what is waiting, then fetches the latest. Runs one at a time; the promise covers every
   * change made before this call.
   */
  sync(): Promise<void> {
    this.wanted = true
    return (this.syncing ??= this.syncWhileWanted())
  }

  /**
   * Fetches as soon as something changes on the server: from another device, or by an agent. Each
   * question stays open there until there is news, or for a few seconds.
   */
  async follow(until: AbortSignal) {
    const askNews = this.options.askNews ?? this.options.ask
    while (!until.aborted) {
      try {
        const path = this.heard === null ? '/changes/last' : `/changes/last?after=${this.heard}`
        const news = (await askNews('GET', path, this.kept.token)) as { last: number }
        if (until.aborted) return
        if (news.last === this.heard) continue
        this.heard = news.last
        await this.sync()
      } catch {
        this.heard = null // what happened meanwhile is not known, so the next answer fetches
        await new Promise((go) => setTimeout(go, ASK_AGAIN_MS))
      }
    }
  }

  private async syncWhileWanted() {
    try {
      while (this.wanted) {
        this.wanted = false
        await this.run()
      }
    } finally {
      this.syncing = null
    }
  }

  private async run() {
    clearTimeout(this.timer)
    const session = this.session
    try {
      await this.sendQueue()
      const street = { ...EMPTY, ...((await this.ask('GET', '/state')) as Partial<Street>) }
      if (session !== this.session) return
      this.kept = { ...this.kept, street }
      this.failures = 0
      this.fetched = true
      this.show({ phase: 'ready', lostSince: null })
      await this.options.storage.keep(this.kept)
      this.syncAgainIn(this.untilHeldIsDue())
    } catch (error) {
      if (session !== this.session) return
      if (error instanceof SignedOut) {
        this.kept = { ...this.kept, token: null }
        this.show({ phase: 'signed-out', lostSince: null }) // the queue stays, for after signing in
        await this.options.storage.keep(this.kept)
      } else if (error instanceof Unreachable) {
        const phase = this.view.phase === 'opening' ? 'signed-out' : this.view.phase
        this.fetched = false
        this.show({ phase, lostSince: this.view.lostSince ?? new Date(this.now()) })
        this.syncAgainIn(RETRY_MS[Math.min(this.failures++, RETRY_MS.length - 1)])
      } else {
        throw error
      }
    }
  }

  private async sendQueue() {
    const session = this.session
    for (const { key } of [...this.queue]) {
      const item = this.queue.find((queued) => queued.key === key)
      if (!item) continue // taken back meanwhile
      if (item.refused !== undefined) continue
      if (item.holdUntil && item.holdUntil > this.now()) {
        if (item.op.do.startsWith('delete-')) continue
        return // what was moved may have been changed again since, and that has to come after
      }
      try {
        const { method, path, body } = request(item.op)
        await this.ask(method, path, body)
      } catch (error) {
        if (!(error instanceof Refused)) throw error
        if (session !== this.session) return
        const refused = { ...item, refused: error.message, refusals: (item.refusals ?? 0) + 1 }
        this.replace(refused)
        await this.options.storage.put(refused)
        continue
      }
      if (session !== this.session) return
      // Now part of the server's data, so our copy of that has it too.
      if (this.kept.street) this.kept = { ...this.kept, street: apply(this.kept.street, item.op) }
      if (item.op.do !== 'add-meal') this.older = apply({ ...EMPTY, meals: this.older }, item.op).meals
      this.queue = this.queue.filter((queued) => queued.key !== key)
      this.show()
      await this.options.storage.drop(key)
    }
  }

  private ask(method: string, path: string, body?: unknown) {
    return this.options.ask(method, path, this.kept.token, body)
  }

  private syncAgainIn(ms: number | undefined) {
    if (ms !== undefined) this.timer = setTimeout(() => void this.sync(), ms)
  }

  private untilHeldIsDue(): number | undefined {
    const due = this.queue.flatMap(({ holdUntil, refused }) => (holdUntil && refused === undefined ? [holdUntil] : []))
    return due.length ? Math.max(0, Math.min(...due) - this.now()) : undefined
  }

  private replace(item: Queued) {
    this.queue = this.queue.map((queued) => (queued.key === item.key ? item : queued))
    this.show()
  }

  private nextKey() {
    const count = String(this.made++).padStart(5, '0')
    return `${String(this.now()).padStart(14, '0')}-${count}-${Math.random().toString(36).slice(2, 8)}`
  }

  /** The server's data, with the older days that were opened. */
  private known(): Street {
    const street = this.kept.street ?? EMPTY
    if (this.older.length === 0) return street
    const sent = new Set(street.meals.map(({ id }) => id))
    return { ...street, meals: [...this.older.filter(({ id }) => !sent.has(id)), ...street.meals] }
  }

  private show(changes: Partial<Pick<View, 'phase' | 'lostSince' | 'past'>> = {}) {
    this.view = {
      ...this.view,
      ...changes,
      street: this.queue.reduce((street, { op }) => apply(street, op), this.known()),
      loaded: this.kept.street !== null,
      fresh: this.fetched,
      queue: this.queue,
      pomodoro: this.kept.pomodoro,
    }
    this.listeners.forEach((listener) => listener())
  }
}

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { apply, EMPTY, type Meal, type Op, type Street } from './ops'
import { Refused, SignedOut, Unreachable, type Ask } from './server'
import { deviceStorage, type Kept } from './storage'
import { ASK_AGAIN_MS, Store, UNDO_MS } from './store'

const DAY = '2026-12-23'
const EGGS: Op = { do: 'add-task', task: { id: 'task-eggs', subject: 'Buy eggs', due: DAY, repeat_days: null } }
const tick = (on = true): Op => ({ do: 'tick-task', id: 'task-eggs', day: DAY, on })

/** A pretend server: keeps a street, and can be unplugged, told to refuse, or lose its answers. */
class Server {
  street: Street = { ...EMPTY, tasks: [{ id: 'task-eggs', subject: 'Buy eggs', due: DAY, repeat_days: null, actor: 'human' }] }
  mode: 'fine' | 'down' | 'refuse' | 'loses answers' | 'signed out' = 'fine'
  wrote: string[] = []
  beforeAnswer: (() => Promise<void>) | undefined
  /** Of a day that is only added up in the street. */
  older: Meal[] = []

  ask: Ask = async (method, path, token) => {
    if (this.mode === 'down') throw new Unreachable('No connection')
    if (path === '/auth/login') return { token: 'key' }
    if (path === '/auth/logout') return {}
    if (this.mode === 'signed out' || token !== 'key') throw new SignedOut('Sign in first.')
    if (path === '/state') {
      await this.beforeAnswer?.()
      return this.street
    }
    if (path.startsWith('/summary')) return { meals: this.older }
    if (this.mode === 'refuse') throw new Refused('This task was deleted.')
    this.wrote.push(`${method} ${path}`)
    const [, , id = '', , day = ''] = path.split('/')
    if (path.includes('/done/')) {
      this.street = apply(this.street, { do: 'tick-task', id, day, on: method === 'PUT' })
    } else if (method === 'DELETE') {
      this.street = apply(this.street, { do: 'delete-task', id })
    }
    if (this.mode === 'loses answers') throw new Unreachable('No connection')
    return {}
  }
}

let server: Server
let name = 0
let device: string
const openStores: Store[] = []

/** The app being started on the same phone. */
async function start() {
  const store = new Store({ storage: deviceStorage(device), ask: (...args) => server.ask(...args), keep: 'token' })
  openStores.push(store)
  await store.open()
  return store
}
async function startSignedIn() {
  const store = await start()
  await store.signIn('Yashas', 'olive press at noon')
  return store
}
/** Killing the app: whatever it still planned to do never happens. */
function kill(store: Store) {
  store.sync = () => Promise.resolve()
}
const isDone = (street: Street) => street.done.some(({ task_id }) => task_id === 'task-eggs')

beforeEach(() => {
  server = new Server()
  device = `phone-${name++}`
})
afterEach(() => {
  openStores.splice(0).forEach(kill)
  vi.useRealTimers()
})

test('a new phone asks for the login; after that it opens by itself', async () => {
  const first = await start()
  expect(first.view.phase).toBe('signed-out')
  await first.signIn('Yashas', 'olive press at noon')
  expect(first.view).toMatchObject({ phase: 'ready', loaded: true, lostSince: null })
  kill(first)
  expect((await start()).view.phase).toBe('ready')
})

test('a tick shows at once and is sent once', async () => {
  const store = await startSignedIn()
  const changing = store.change(tick(), 'Buy eggs')
  expect(isDone(store.view.street)).toBe(true)
  await changing
  await store.sync()
  expect(server.wrote).toEqual([`PUT /tasks/task-eggs/done/${DAY}`])
  expect(store.view.queue).toEqual([])
})

test('airplane mode: a tick survives the app being closed and is saved once', async () => {
  const before = await startSignedIn()
  server.mode = 'down'
  await before.change(tick(), 'Buy eggs')
  kill(before)

  const after = await start()
  expect(isDone(after.view.street)).toBe(true)
  expect(after.view.queue).toHaveLength(1)
  expect(after.view.lostSince).toBeInstanceOf(Date)

  server.mode = 'fine'
  await after.sync()
  expect(server.wrote).toEqual([`PUT /tasks/task-eggs/done/${DAY}`])
  expect(after.view).toMatchObject({ queue: [], lostSince: null })
  kill(after)
  expect(isDone((await start()).view.street)).toBe(true)
})

test('an answer that got lost is asked for again, and nothing is saved twice', async () => {
  const store = await startSignedIn()
  server.mode = 'loses answers'
  await store.change(tick(), 'Buy eggs')
  await store.sync()
  expect(store.view.queue).toHaveLength(1)
  server.mode = 'fine'
  await store.sync()
  expect(server.wrote.length).toBeGreaterThan(1) // it really was sent again
  expect(server.street.done).toHaveLength(1)
  expect(store.view.queue).toEqual([])
})

test('changes are sent in the order they were made', async () => {
  const store = await startSignedIn()
  server.mode = 'down'
  await store.change(tick(), 'Buy eggs')
  await store.change(tick(false), 'Buy eggs')
  await store.change(tick(), 'Buy eggs')
  server.mode = 'fine'
  await store.sync()
  expect(server.wrote.map((line) => line.split(' ')[0])).toEqual(['PUT', 'DELETE', 'PUT'])
  expect(isDone(server.street)).toBe(true)
})

test('it tries again by itself when the connection returns', async () => {
  const store = await startSignedIn()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  server.mode = 'down'
  await store.sync()
  expect(store.view.lostSince).not.toBeNull()
  server.mode = 'fine'
  await vi.advanceTimersByTimeAsync(2_000)
  expect(store.view.lostSince).toBeNull()
})

test('a refused change is kept, does not block others, and can be retried or discarded', async () => {
  const store = await startSignedIn()
  server.mode = 'refuse'
  const key = await store.change(tick(), 'Buy eggs')
  await store.sync()
  expect(store.view.queue[0]).toMatchObject({ refused: 'This task was deleted.', refusals: 1 })
  await store.retry(key)
  expect(store.view.queue[0]).toMatchObject({ refusals: 2 })
  kill(store)

  const later = await start()
  expect(later.view.queue[0]).toMatchObject({ about: 'Buy eggs', refusals: 2 })
  server.mode = 'fine'
  await later.change({ do: 'edit-task', id: 'task-eggs', change: { subject: 'Eggs' } }, 'Eggs')
  await later.sync()
  expect(server.wrote).toEqual(['PATCH /tasks/task-eggs'])
  await later.drop(key)
  expect(later.view.queue).toEqual([])
  kill(later)
  expect((await start()).view.queue).toEqual([])
})

test('a delete can be taken back for eight seconds, then it is sent', async () => {
  const store = await startSignedIn()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  const remove: Op = { do: 'delete-task', id: 'task-eggs' }
  const key = await store.change(remove, 'Buy eggs', UNDO_MS)
  await store.sync()
  expect(store.view.street.tasks).toEqual([])
  expect(server.wrote).toEqual([])
  await store.drop(key)
  expect(store.view.street.tasks).toHaveLength(1)

  await store.change(remove, 'Buy eggs', UNDO_MS)
  await store.sync()
  await vi.advanceTimersByTimeAsync(UNDO_MS + 100)
  expect(server.wrote).toEqual(['DELETE /tasks/task-eggs'])
})

test('what was moved waits for its undo, and what is changed after it waits behind it', async () => {
  const store = await startSignedIn()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  const later = { due: '2026-12-26', starts_at: '17:00', ends_at: '18:00' }
  await store.change({ do: 'edit-task', id: 'task-eggs', change: later }, 'Buy eggs', UNDO_MS)
  await store.change({ do: 'edit-task', id: 'task-eggs', change: { due: '2026-12-27' } }, 'Buy eggs')
  await store.sync()
  expect(store.view.street.tasks[0]).toMatchObject({ due: '2026-12-27', starts_at: '17:00' })
  expect(server.wrote).toEqual([])
  await vi.advanceTimersByTimeAsync(UNDO_MS + 100)
  await vi.waitFor(() => expect(store.view.queue).toEqual([]))
  expect(server.wrote).toEqual(['PATCH /tasks/task-eggs', 'PATCH /tasks/task-eggs'])
})

test('when the login ends, changes wait until after signing in again', async () => {
  const store = await startSignedIn()
  server.mode = 'signed out'
  await store.change(tick(), 'Buy eggs')
  await store.sync()
  expect(store.view.phase).toBe('signed-out')
  server.mode = 'fine'
  await store.signIn('Yashas', 'olive press at noon')
  expect(isDone(server.street)).toBe(true)
  expect(store.view.queue).toEqual([])
})

test('signing out leaves nothing on the phone, even if an answer arrives late', async () => {
  const store = await startSignedIn()
  const plan = { focus: 25, rest: 5, rounds: 1, task_id: 'task-eggs', ids: ['one'], round: 1, resting: false }
  await store.turn({ ...plan, since: `${DAY}T10:00:00Z` }, [], '')
  let answer = () => {}
  server.beforeAnswer = () => new Promise((resolve) => (answer = resolve))
  const late = store.sync()
  await vi.waitFor(() => expect(answer).not.toBe(undefined))
  await new Promise((resolve) => setTimeout(resolve, 5))
  await store.signOut()
  answer()
  await late
  expect(store.view).toMatchObject({ phase: 'signed-out', loaded: false, street: EMPTY })
  expect(await deviceStorage(device).load()).toEqual({ kept: { token: null, street: null, pomodoro: null }, queue: [] })
})

test('a new task made offline can be ticked before it was ever sent', async () => {
  const store = await startSignedIn()
  server.street = EMPTY
  await store.sync()
  server.mode = 'down'
  await store.change(EGGS, 'Buy eggs')
  await store.change(tick(), 'Buy eggs')
  expect(isDone(store.view.street)).toBe(true)
  server.mode = 'fine'
  await store.sync()
  expect(server.wrote).toEqual(['POST /tasks', `PUT /tasks/task-eggs/done/${DAY}`])
})

test('a copy kept by an older version of the app opens, without what came later', async () => {
  const { tasks, done, habits, next_position } = server.street
  const old = { tasks, done, habits, next_position } as Street
  await deviceStorage(device).keep({ token: 'key', street: old } as Kept)
  server.mode = 'down'
  const store = await start()
  expect(store.view.street).toMatchObject({ tasks, sessions: [], notes: [], quotes: [] })
  expect(store.view.pomodoro).toBeNull()
})

test('undoing an agent change sends what waits first, and needs a connection', async () => {
  const store = await startSignedIn()
  server.wrote = []
  const ticked = store.change(tick(), 'Buy eggs')
  await store.undo('change-1')
  await ticked
  expect(server.wrote).toEqual([`PUT /tasks/task-eggs/done/${DAY}`, 'POST /changes/change-1/undo'])
  server.mode = 'down'
  await expect(store.undo('change-2')).rejects.toThrow(Unreachable)
  server.mode = 'fine'
  await store.sync()
  expect(server.wrote).toHaveLength(2)
})

test('what another device changes arrives without asking, also after a lost connection', async () => {
  const store = await startSignedIn()
  let last = 1
  let tell = () => {}
  const asked: string[] = []
  const change = (street: Street) => {
    server.street = street
    last++
    tell()
  }
  store['options'].askNews = async (_, path) => {
    asked.push(path)
    if (server.mode === 'down') throw new Unreachable('No connection')
    if (path.endsWith(`after=${last}`)) await new Promise<void>((resolve) => (tell = resolve))
    return { last }
  }
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const closed = new AbortController()
  const following = store.follow(closed.signal)
  await vi.waitFor(() => expect(asked).toEqual(['/changes/last', '/changes/last?after=1']))

  change(apply(server.street, tick()))
  await vi.waitFor(() => expect(isDone(store.view.street)).toBe(true))

  await vi.waitFor(() => expect(asked).toHaveLength(3))
  server.mode = 'down'
  tell()
  await vi.waitFor(() => expect(asked).toHaveLength(4))
  server.mode = 'fine'
  change(apply(server.street, tick(false)))
  await vi.advanceTimersByTimeAsync(ASK_AGAIN_MS)
  await vi.waitFor(() => expect(isDone(store.view.street)).toBe(false))
  expect(asked[4]).toBe('/changes/last')

  closed.abort()
  tell()
  await following
})

test('an older day that was opened: changes show at once and stay, and signing out forgets it', async () => {
  const asked = { eaten_at: '2026-11-30T08:00:00Z', asked_at: '2026-11-30T08:00:00Z', actor: 'human', photo: false }
  const poha = { id: 'meal-poha', day: '2026-11-30', text: 'Poha', kcal: 300, protein: 8, carbs: 50, fat: 9, basis: '' }
  server.older = [{ ...poha, ...asked, counted_by: 'agent:hygeia' }]
  const store = await startSignedIn()
  const kcal = () => store.view.street.meals.map((meal) => meal.kcal)
  expect(kcal()).toEqual([])
  await store.openDay(poha.day)
  expect(kcal()).toEqual([300])

  server.mode = 'down'
  await store.change({ do: 'count-meal', id: poha.id, count: { kcal: 350, protein: 8, carbs: 50, fat: 9 } }, 'Poha')
  expect(kcal()).toEqual([350])
  await expect(store.openDay(poha.day)).rejects.toThrow(Unreachable)
  server.mode = 'fine'
  await store.sync()
  expect(store.view.queue).toEqual([])
  expect(kcal()).toEqual([350]) // sent, but not fetched again

  // A meal of today is the server's to list, also after it was deleted elsewhere.
  await store.change({ do: 'add-meal', meal: { id: 'meal-tea', day: DAY, eaten_at: '2026-12-23T08:00:00Z', text: 'Tea' } }, 'Tea')
  await store.sync()
  expect(kcal()).toEqual([350])

  await store.signOut()
  expect(kcal()).toEqual([])
})

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { bellsOf, keepBells, keepRounds, type Bell } from './rounds'
import { apply, EMPTY, type Op, type SessionChange, type Street } from './street/ops'
import type { Pomodoro } from './street/pomodoro'
import { Unreachable, type Ask } from './street/server'
import { deviceStorage } from './street/storage'
import { Store } from './street/store'
import { keepWidgets, type WidgetsPlugin, type WidgetTick } from './widgets'

const DAY = '2026-12-23'
const at = (clock: string) => `${DAY}T${clock}:00Z`
const ms = (clock: string) => Date.parse(at(clock))
const READ = { id: 'read', subject: 'Read 30 pages', due: DAY, repeat_days: '0123456', actor: 'human' }
const FIRST: Op = {
  do: 'start-session', session: { id: 'one', task_id: 'read', subtask_id: null, day: DAY, started_at: at('10:00') },
}
const BEGUN: Pomodoro = {
  focus: 25, rest: 5, rounds: 3, task_id: 'read', ids: ['one', 'two', 'three'], round: 1, resting: false, since: at('10:00'),
}

/** A pretend server, which another device can write to as well. */
let street: Street
let down: boolean
let name = 0
let rang: Bell[][]
const stops: (() => void)[] = []

const ask: Ask = (method, path, _token, body) => {
  if (down) return Promise.reject(new Unreachable('No connection'))
  if (path === '/auth/login') return Promise.resolve({ token: 'key' })
  if (path === '/state') return Promise.resolve(street)
  const id = path.split('/')[2] ?? ''
  if (path === '/sessions') street = apply(street, { do: 'start-session', session: body } as Op)
  else if (method === 'PATCH') street = apply(street, { do: 'edit-session', id, change: body as SessionChange })
  else if (path.startsWith('/sessions/')) street = apply(street, { do: 'delete-session', id })
  return Promise.resolve({})
}

/** The app is opened, on the same phone as before. */
async function open() {
  const store = new Store({ storage: deviceStorage(`rounds-${name}`), ask, keep: 'token' })
  stops.push(keepRounds(store), keepBells(store, { bells: ({ bells }) => Promise.resolve(void rang.push(bells)) }))
  await store.open()
  return store
}
async function begin() {
  const store = await open()
  await store.signIn('Yashas', 'olive press at noon')
  await store.turn(BEGUN, [FIRST], 'Read 30 pages')
  await store.sync()
  return store
}
/** Killed, or put to sleep: nothing happens by itself any more. */
const close = () => stops.splice(0).forEach((stop) => stop())
const wake = () => document.dispatchEvent(new Event('visibilitychange'))

const times = (of: Street) =>
  of.sessions.map(({ id, started_at, ended_at }) => [id, started_at.slice(11, 16), ended_at?.slice(11, 16) ?? null])

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], shouldAdvanceTime: true })
  vi.setSystemTime(ms('10:00'))
  street = { ...EMPTY, tasks: [READ] }
  down = false
  rang = []
  name++
})
afterEach(() => {
  close()
  vi.useRealTimers()
})

test('rounds and breaks follow each other by themselves, and are saved as they end', async () => {
  const store = await begin()
  await vi.advanceTimersByTimeAsync(25 * 60_000)
  expect(store.view.pomodoro).toMatchObject({ round: 1, resting: true, since: at('10:25') })
  expect(times(store.view.street)).toEqual([['one', '10:00', '10:25']])
  await vi.advanceTimersByTimeAsync(5 * 60_000)
  expect(store.view.pomodoro).toMatchObject({ round: 2, resting: false })
  await vi.advanceTimersByTimeAsync(60 * 60_000)
  await store.sync()
  expect(times(street)).toEqual([['one', '10:00', '10:25'], ['two', '10:30', '10:55'], ['three', '11:00', '11:25']])
  expect(store.view.pomodoro).toMatchObject({ round: 3, resting: true }) // home
})

test('killed in a break and opened again an hour later: as if it had been open all along', async () => {
  await begin()
  await vi.advanceTimersByTimeAsync(27 * 60_000)
  close()
  vi.setSystemTime(ms('11:10'))
  const store = await open()
  await vi.waitFor(() => expect(store.view.pomodoro).toMatchObject({ round: 3, resting: false, since: at('11:00') }))
  await store.sync()
  expect(times(street)).toEqual([['one', '10:00', '10:25'], ['two', '10:30', '10:55'], ['three', '11:00', null]])
})

test('without a connection it goes on all the same, and is sent once there is one', async () => {
  const store = await begin()
  down = true
  await store.sync()
  close()
  vi.setSystemTime(ms('10:57'))
  const again = await open()
  await vi.waitFor(() => expect(again.view.pomodoro).toMatchObject({ round: 2, resting: true }))
  expect(times(street)).toEqual([['one', '10:00', null]])
  down = false
  await again.sync()
  expect(times(street)).toEqual([['one', '10:00', '10:25'], ['two', '10:30', '10:55']])
})

test('a timer started on the PC while the phone slept goes on, and the rounds end where it began', async () => {
  const store = await begin()
  close()
  street = apply(street, {
    do: 'start-session', session: { id: 'on-pc', task_id: 'read', subtask_id: null, day: DAY, started_at: at('10:40') },
  })
  vi.setSystemTime(ms('11:10'))
  stops.push(keepRounds(store))
  wake()
  await vi.waitFor(() => expect(store.view.pomodoro).toBeNull())
  await store.sync()
  expect(times(street)).toEqual([['one', '10:00', '10:25'], ['on-pc', '10:40', null], ['two', '10:30', '10:40']])
})

test('stopped on the PC: no break, and no round after it', async () => {
  const store = await begin()
  street = apply(street, { do: 'edit-session', id: 'one', change: { ended_at: at('10:00') } })
  await store.sync()
  expect(store.view.pomodoro).toBeNull()
  expect(rang.at(-1)).toEqual([])
})

test('a discarded round comes back with its rounds when that is undone', async () => {
  const store = await begin()
  const key = await store.change({ do: 'delete-session', id: 'one' }, 'the session', 8000)
  expect(rang.at(-1)).toEqual([])
  await store.drop(key)
  expect(store.view.pomodoro).toEqual(BEGUN)
  expect(rang.at(-1)).toHaveLength(5)
  await store.change({ do: 'delete-session', id: 'one' }, 'the session', 8000)
  await vi.advanceTimersByTimeAsync(9000)
  await vi.waitFor(() => expect(store.view.pomodoro).toBeNull())
  expect(street.sessions).toEqual([])
})

test('home is over when the day is', async () => {
  const store = await begin()
  await vi.advanceTimersByTimeAsync(90 * 60_000)
  close()
  vi.setSystemTime(ms('22:20')) // 03:50 in India
  stops.push(keepRounds(store))
  expect(store.view.pomodoro).not.toBeNull()
  vi.setSystemTime(ms('22:40'))
  wake()
  expect(store.view.pomodoro).toBeNull()
})

test('every bell is planned at the start, for a phone that will be asleep, and only once', async () => {
  const store = await begin()
  const plans = rang.filter((bells) => bells.length > 0)
  expect(plans).toHaveLength(1)
  // The time in India is five and a half hours ahead.
  expect(plans[0]?.map(({ at, title, text }) => [new Date(at).toISOString().slice(11, 16), title, text])).toEqual([
    ['10:25', 'Round 1 is done', 'Break for 5 min, until 16:00'],
    ['10:30', 'The break is over. Round 2 of 3', 'Read 30 pages, until 16:25'],
    ['10:55', 'Round 2 is done', 'Break for 5 min, until 16:30'],
    ['11:00', 'The break is over. Round 3 of 3', 'Read 30 pages, until 16:55'],
    ['11:25', 'Home. All 3 rounds are done', 'Read 30 pages'],
  ])
  const planned = rang.length
  await vi.advanceTimersByTimeAsync(31 * 60_000)
  expect(rang).toHaveLength(planned)
  await store.turn(null, [], '')
  expect(rang.at(-1)).toEqual([])
})

test('one round is just that', () => {
  const one = { ...BEGUN, rounds: 1, ids: ['one'] }
  expect(bellsOf(one, 'Read 30 pages', ms('10:01'))).toEqual([{ at: ms('10:25'), title: 'Home. The round is done', text: 'Read 30 pages' }])
})

test('a tick on a widget ended the rounds when it was made, also if they were worked out beyond it', async () => {
  const store = await begin()
  await vi.advanceTimersByTimeAsync(61 * 60_000)
  let ticks: WidgetTick[] = [
    { kind: 'tasks', id: 'read', day: DAY, on: true, at: at('10:41'), name: 'Read 30 pages', state: 'saved' },
  ]
  const widgets: WidgetsPlugin = {
    show: () => Promise.resolve(), forget: () => Promise.resolve(), keyboard: () => Promise.resolve(),
    ticks: () => Promise.resolve({ ticks }), took: () => Promise.resolve(void (ticks = [])),
  }
  stops.push(keepWidgets(store, widgets))
  await vi.waitFor(() => expect(store.view.pomodoro).toBeNull())
  await store.sync()
  expect(times(street)).toEqual([['one', '10:00', '10:25'], ['two', '10:30', '10:41']])
})

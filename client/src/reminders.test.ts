import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keepReminders, LOOK_MS } from './reminders'
import { apply, EMPTY, type CalendarEvent, type EventValues, type Op, type Street } from './street/ops'
import type { Due } from './street/reminders'
import { Unreachable, type Ask } from './street/server'
import { deviceStorage } from './street/storage'
import { Store } from './street/store'

const DAY = '2026-12-28'
const LECTURE: CalendarEvent = {
  ...{ id: 'lecture', title: 'DSA lecture', day: DAY, last_day: DAY, starts_at: '10:00', ends_at: '11:00' },
  ...{ repeat_days: null, until: null, place: 'Hall 2', label: '', remind: 10, actor: 'human' },
}
const at = (clock: string) => new Date(`${DAY}T${clock}`)

let street: Street
let down: boolean
let rang: Due[]
let name = 0
let stop: () => void

const ask: Ask = (method, path, _token, body) => {
  if (down) return Promise.reject(new Unreachable('No connection'))
  if (path === '/auth/login') return Promise.resolve({ token: 'key' })
  if (path === '/state') return Promise.resolve(street)
  const id = path.split('/')[2] ?? ''
  if (path === '/events') street = apply(street, { do: 'add-event', event: body } as Op)
  else if (method === 'PATCH') street = apply(street, { do: 'edit-event', id, change: body as Partial<EventValues> })
  else if (method === 'DELETE') street = apply(street, { do: 'delete-event', id })
  return Promise.resolve({})
}

async function start(clock: string, events: CalendarEvent[] = []) {
  vi.setSystemTime(at(clock))
  street = { ...EMPTY, events }
  const store = new Store({ storage: deviceStorage(`reminders-${name++}`), ask, keep: 'token' })
  stop = keepReminders(store, (due) => rang.push(due))
  await store.open()
  await store.signIn('Yashas', 'olive press at noon')
  return store
}
const until = (clock: string) => vi.advanceTimersByTimeAsync(at(clock).getTime() - Date.now())

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  down = false
  rang = []
})
afterEach(() => {
  stop()
  vi.useRealTimers()
})

test('it rings once, ten minutes before, also without a connection', async () => {
  await start('09:00', [LECTURE])
  down = true
  await until('09:49:59')
  expect(rang).toEqual([])
  await vi.advanceTimersByTimeAsync(LOOK_MS + 1000)
  expect(rang).toMatchObject([{ id: 'lecture', day: DAY, title: 'DSA lecture', text: '10:00 to 11:00. Hall 2' }])
  await until('12:00')
  expect(rang).toHaveLength(1)
})

test('after the PC slept it rings for what is not over yet', async () => {
  const early = { ...LECTURE, id: 'early', starts_at: '08:00', ends_at: '09:00' }
  await start('07:00', [early, LECTURE])
  vi.setSystemTime(at('10:20')) // no timer ran meanwhile
  await vi.advanceTimersByTimeAsync(LOOK_MS)
  expect(rang.map(({ id }) => id)).toEqual(['lecture'])
})

test('opened when it is past already, it stays silent', async () => {
  await start('09:55', [LECTURE])
  await until('10:30')
  expect(rang).toEqual([])
})

test('what an agent adds too late rings at once, and so does an event it moves', async () => {
  const store = await start('09:55')
  street = { ...street, events: [LECTURE] }
  await store.sync()
  expect(rang).toHaveLength(1)
  street = apply(street, { do: 'edit-event', id: 'lecture', change: { starts_at: '10:30', ends_at: '11:30' } })
  await store.sync()
  expect(rang).toHaveLength(1)
  await until('10:21')
  expect(rang.map(({ text }) => text)).toEqual(['10:00 to 11:00. Hall 2', '10:30 to 11:30. Hall 2'])
})

test('what is written here too late does not ring, and one that waits to be sent does in time', async () => {
  const store = await start('09:55')
  down = true
  const { actor: _, ...lecture } = LECTURE
  await store.change({ do: 'add-event', event: lecture }, 'DSA lecture')
  await store.change({ do: 'add-event', event: { ...lecture, id: 'lab', starts_at: '14:00', ends_at: '16:00' } }, 'Lab')
  await until('10:30')
  expect(rang).toEqual([])
  await until('13:51')
  expect(rang.map(({ id }) => id)).toEqual(['lab'])
})

test('deleted it does not ring, and one brought back does not ring again', async () => {
  const lab = { ...LECTURE, id: 'lab', starts_at: '14:00', ends_at: '16:00' }
  const store = await start('09:00', [LECTURE, lab])
  await store.change({ do: 'delete-event', id: 'lab' }, 'Lab')
  await until('09:51')
  const key = await store.change({ do: 'delete-event', id: 'lecture' }, 'DSA lecture', 8000)
  await store.drop(key)
  await until('15:00')
  expect(rang.map(({ id }) => id)).toEqual(['lecture'])
})

test('nobody is signed in: nothing rings', async () => {
  const store = await start('09:00', [LECTURE])
  await store.signOut()
  await until('10:30')
  expect(rang).toEqual([])
})

import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { joinLines, todayLine } from './screens/words'
import { dayOf, dayToEnd, type DayEnd } from './street/days'
import { apply, EMPTY, type Op, type Street } from './street/ops'
import { Unreachable, type Ask } from './street/server'
import { deviceStorage } from './street/storage'
import { Store } from './street/store'
import { subtasksLine } from './street/subtasks'
import { habitsFor, streakLine, tasksToday, tasksTomorrow } from './street/views'
import { keepWidgets, SETTLE_MS, type WidgetsPlugin, type WidgetTick } from './widgets'

type Shown = {
  tasks: { id: string; line: string; done: boolean }[]
  habits: { id: string; line: string; done: boolean }[]
  /** How many of the habits that are meant for the day are done, and how many there are. */
  of_the_day: [number, number]
  tomorrow: number
}
type Examples = {
  days: { zone: string; day_ends: DayEnd[]; cases: { now: string; day: string; to_end: string | null }[] }
  state: Partial<Street>
  cases: { about: string; day: string; ticks: WidgetTick[]; shown: Shown }[]
}

/** WidgetsTest.java holds the widgets to the same examples. */
const { days, state, cases } = JSON.parse(readFileSync(join(import.meta.dirname, 'widgets.examples.json'), 'utf8')) as Examples

test.each(days.cases)('at $now it is $day', ({ now, day, to_end }) => {
  expect(process.env.TZ).toBe(days.zone)
  expect([dayOf(new Date(now), days.day_ends), dayToEnd(new Date(now), days.day_ends)]).toEqual([day, to_end])
})

test.each(cases)('the app shows what the widgets do: $about', ({ day, ticks, shown }) => {
  const ops = ticks.map(({ kind, id, day, on }): Op => ({ do: kind === 'tasks' ? 'tick-task' : 'tick-habit', id, day, on }))
  const street = ops.reduce(apply, { ...EMPTY, ...state })
  const tasks = tasksToday(street, day).map((one) => ({
    id: one.task.id,
    line: joinLines(todayLine(one, street.habits, day), subtasksLine(street, one.task.id)),
    done: one.done,
  }))
  const habits = street.habits.map((habit) => ({
    id: habit.id,
    line: streakLine(habit, day),
    done: habit.days.includes(day),
  }))
  const meant = habitsFor(street.habits, day)
  const of_the_day = [meant.filter(({ days }) => days.includes(day)).length, meant.length]
  expect({ tasks, habits, of_the_day, tomorrow: tasksTomorrow(street, day).length }).toEqual(shown)
})

// --- Handing over, with a pretend server and pretend widgets

const DAY = '2026-12-23'
const EGGS = { id: 'eggs', subject: 'Buy eggs', due: DAY, repeat_days: null, actor: 'human' as const }
const tick = (state: WidgetTick['state']): WidgetTick => ({ kind: 'tasks', id: 'eggs', day: DAY, on: true, at: `${DAY}T12:30:00Z`, name: 'Buy eggs', state })

let street: Street
let down: boolean
let wrote: string[]
let sent: [string, unknown][]
let name = 0
let onWidgets: WidgetTick[]
let did: [string, unknown?][]
let stop: () => void = () => undefined

const ask: Ask = (method, path, _token, body) => {
  if (down) return Promise.reject(new Unreachable('No connection'))
  if (path === '/auth/login') return Promise.resolve({ token: 'key' })
  if (path === '/state') return Promise.resolve(street)
  wrote.push(`${method} ${path}`)
  sent.push([`${method} ${path}`, body])
  if (path.includes('/done/')) street = apply(street, { do: 'tick-task', id: 'eggs', day: DAY, on: method === 'PUT' })
  return Promise.resolve({})
}
const widgets: WidgetsPlugin = {
  show: (handed) => Promise.resolve(void did.push(['show', handed])),
  forget: () => Promise.resolve(void did.push(['forget'])),
  ticks: () => Promise.resolve({ ticks: onWidgets }),
  took: ({ ticks }) => {
    did.push(['took', ticks])
    onWidgets = []
    return Promise.resolve()
  },
  keyboard: () => Promise.resolve(),
}
const settled = () => vi.advanceTimersByTimeAsync(SETTLE_MS + 50)
const start = () => {
  const store = new Store({ storage: deviceStorage(`widgets-${name}`), ask, keep: 'token' })
  stop = keepWidgets(store, widgets)
  return store
}
async function signedIn() {
  const store = start()
  await store.open()
  await store.signIn('Yashas', 'olive press at noon')
  await settled()
  did = []
  return store
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 23, 18, 10), toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  street = { ...EMPTY, tasks: [EGGS] }
  down = false
  wrote = []
  sent = []
  onWidgets = []
  did = []
  name++
})
afterEach(() => {
  stop()
  vi.useRealTimers()
})

test('a change is handed over once it is made, and signing out leaves nothing', async () => {
  const store = await signedIn()
  await store.change({ do: 'tick-task', id: 'eggs', day: DAY, on: true }, 'Buy eggs')
  await settled()
  const done = [{ task_id: 'eggs', day: DAY }]
  expect(did.at(-1)).toMatchObject(['show', { token: 'key', day: DAY, waits: false, marks: {}, street: { done } }])
  await store.signOut()
  await settled()
  expect(did.at(-1)).toEqual(['forget'])
})

test('the reminders are told which events were just written here', async () => {
  const store = await signedIn()
  const call = { id: 'call', title: 'Call', day: DAY, last_day: DAY, starts_at: '18:15', ends_at: '19:00', repeat_days: null, until: null, place: '', label: '', remind: 10 }
  await store.change({ do: 'add-event', event: call }, 'Call')
  await settled()
  expect(did[0]).toMatchObject(['show', { written: ['call'], street: { events: [{ id: 'call', remind: 10 }] } }])
  street = { ...street, events: [{ ...call, actor: 'human' }, { ...call, id: 'lab', actor: 'agent:noesis' }] }
  await store.sync() // from an agent
  await settled()
  expect(did.at(-1)).toMatchObject(['show', { written: [], street: { events: [{ id: 'call' }, { id: 'lab' }] } }])
})

test('without a connection the widgets are told what waits in the app', async () => {
  const store = await signedIn()
  down = true
  await store.change({ do: 'tick-task', id: 'eggs', day: DAY, on: true }, 'Buy eggs')
  await settled()
  expect(did.at(-1)).toMatchObject(['show', { waits: true, marks: { eggs: 'queued' } }])
})

test('a tick that waits on a widget is shown and sent by the app', async () => {
  await signedIn()
  stop()
  onWidgets = [tick('waiting')]
  const store = start()
  await store.open()
  await settled()
  expect(did[0]).toEqual(['took', [tick('waiting')]])
  expect(wrote).toEqual(['PUT /tasks/eggs/done/2026-12-23'])
  expect(store.view.street.done).toHaveLength(1)
})

test('one that is saved already shows without a connection, is not sent again, and older data is not handed over', async () => {
  await signedIn()
  stop()
  onWidgets = [tick('saved')]
  down = true
  const store = start()
  await store.open()
  await settled()
  expect(store.view.street.done).toEqual([{ task_id: 'eggs', day: DAY }])
  expect(store.view.queue).toEqual([])
  expect(did.map(([what]) => what)).toEqual(['took'])
  expect(wrote).toEqual([])
})

test('a task ticked on a widget has its timer stopped at that moment', async () => {
  const running = { id: 'one', task_id: 'eggs', subtask_id: null, day: DAY, started_at: `${DAY}T12:00:00Z`, ended_at: null, note: '' }
  street = { ...street, sessions: [{ ...running, actor: 'human' }] }
  await signedIn()
  stop()
  onWidgets = [tick('saved')]
  await start().open()
  await settled()
  expect(sent).toEqual([['PATCH /sessions/one', { ended_at: `${DAY}T12:30:00Z` }]])
})

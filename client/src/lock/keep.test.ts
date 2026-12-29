import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { apply, EMPTY, type Op, type Street } from '../street/ops'
import { cut, goOn, turnNow, type Pomodoro } from '../street/pomodoro'
import type { Ask } from '../street/server'
import { deviceStorage } from '../street/storage'
import { Store } from '../street/store'
import { heldOf, keepLock } from './keep'
import type { Held } from './plugin'

const DAY = '2026-12-23'
const at = (clock: string) => `${DAY}T${clock}:00Z`
const ms = (clock: string) => Date.parse(at(clock))
const READ = { id: 'read', subject: 'Read 30 pages', due: DAY, repeat_days: '0123456', actor: 'human' }
const start = (id: string, clock: string): Op => ({
  do: 'start-session', session: { id, task_id: 'read', subtask_id: null, day: DAY, started_at: at(clock) },
})
const BEGUN: Pomodoro = {
  focus: 25, rest: 5, rounds: 3, task_id: 'read', ids: ['one', 'two', 'three'], round: 1, resting: false, since: at('10:00'),
}
const streetWith = (...ops: Op[]) => ops.reduce<Street>(apply, { ...EMPTY, tasks: [READ] })
/** '10:00 to 10:25', with the round if there is one. */
const times = (held: readonly Held[]) =>
  held.map(({ id, from, to, round }) => {
    const clock = (time: number) => new Date(time).toISOString().slice(11, 16)
    return `${id} ${clock(from)} to ${to === null ? 'the end' : clock(to)}${round ? `, round ${round}` : ''}`
  })
const heldAt = (clock: string, street: Street, pomodoro: Pomodoro | null = null) =>
  times(heldOf({ street, pomodoro, queue: [] }, ms(clock)))

test('a session without rounds has no end until it is stopped', () => {
  const street = streetWith(start('a', '10:00'))
  expect(heldOf({ street, pomodoro: null, queue: [] }, ms('10:01'))).toEqual([
    { id: 'a', from: ms('10:00'), to: null, task: 'Read 30 pages', round: 0, rounds: 0 },
  ])
  const stopped = apply(street, { do: 'edit-session', id: 'a', change: { ended_at: at('10:40') } })
  expect(heldAt('10:41', stopped)).toEqual(['a 10:00 to 10:40'])
})

test('all rounds of a pomodoro are known at its start, and no break is among them', () => {
  expect(heldAt('10:00', streetWith(start('one', '10:00')), BEGUN)).toEqual([
    'one 10:00 to 10:25, round 1', 'two 10:30 to 10:55, round 2', 'three 11:00 to 11:25, round 3',
  ])
})

test('a round that ran to its end keeps its times in the break: nobody stopped it', () => {
  const street = streetWith(start('one', '10:00'))
  const { pomodoro, street: resting } = goOn(BEGUN, street, ms('10:26'))
  expect(pomodoro).toMatchObject({ round: 1, resting: true })
  expect(heldAt('10:26', resting, pomodoro)).toEqual([
    'one 10:00 to 10:25', 'two 10:30 to 10:55, round 2', 'three 11:00 to 11:25, round 3',
  ])
})

test('a break taken early shows a round that was cut short', () => {
  const { pomodoro, street } = turnNow(BEGUN, streetWith(start('one', '10:00')), ms('10:03'))
  expect(heldAt('10:03', street, pomodoro)).toEqual([
    'one 10:00 to 10:03', 'two 10:08 to 10:33, round 2', 'three 10:38 to 11:03, round 3',
  ])
})

test('stopped for good: the rounds to come are gone', () => {
  const street = streetWith(start('one', '10:00'))
  const after = cut(BEGUN, street, at('10:12')).reduce<Street>(apply, street)
  expect(heldAt('10:12', after)).toEqual(['one 10:00 to 10:12'])
})

test('work of days ago is not told', () => {
  const street = streetWith(start('a', '10:00'), { do: 'edit-session', id: 'a', change: { ended_at: at('10:40') } })
  expect(times(heldOf({ street, pomodoro: null, queue: [] }, ms('10:41') + 24 * 3600_000))).toEqual([])
})

// --- With a store

let street: Street
const ask: Ask = (_method, path) =>
  Promise.resolve(path === '/auth/login' ? { token: 'key' } : path === '/state' ? street : {})
let told: string[][]
let name = 0
const stops: (() => void)[] = []
function open() {
  const store = new Store({ storage: deviceStorage(`lock-${++name}`), ask, keep: 'token' })
  stops.push(keepLock(store, { hold: ({ held }) => Promise.resolve(void told.push(times(held))) }))
  return store
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: ms('10:00') })
  street = streetWith()
  told = []
})
afterEach(() => {
  stops.splice(0).forEach((stop) => stop())
  vi.useRealTimers()
})

test('the phone is told once for every change, and not before the app knows how things stand', async () => {
  const store = open()
  expect(told).toEqual([])
  await store.open()
  await store.signIn('Yashas', 'olive press at noon')
  expect(told).toEqual([[]])
  street = streetWith(start('a', '10:00'))
  await store.change(start('a', '10:00'), 'Read 30 pages')
  await store.sync()
  expect(told).toEqual([[], ['a 10:00 to the end']])
})

test('signed out, nothing is held any more: the phone counts that as stopped', async () => {
  const store = open()
  await store.open()
  await store.signIn('Yashas', 'olive press at noon')
  await store.change(start('a', '10:00'), 'Read 30 pages')
  await store.signOut()
  expect(told.at(-1)).toEqual([])
})

import { describe, expect, test } from 'vitest'
import { canMove, heldFrom, heldName, heldOne, moveOp, type Held } from './moving'
import { apply, EMPTY, type CalendarEvent, type Street, type Task } from './ops'

const TODAY = '2026-12-23' // a Wednesday
const LECTURE: CalendarEvent = {
  ...{ id: 'lecture', title: 'DSA lecture', day: '2026-12-02', last_day: '2026-12-02', starts_at: '10:00', ends_at: '11:30' },
  ...{ repeat_days: '02', until: '2027-04-30', skip: '2026-12-09', place: 'Hall 2', label: 'College', remind: 10, actor: 'agent:noesis' },
}
const EXAM: CalendarEvent = { ...LECTURE, id: 'exam', title: 'Exam', day: TODAY, last_day: TODAY, repeat_days: null, until: null, skip: null }
const SET: Task = { id: 'set', subject: 'Problem set', due: TODAY, repeat_days: null, starts_at: '17:00', ends_at: '18:30', actor: 'human' }
const EGGS: Task = { id: 'eggs', subject: 'Buy eggs', due: '2026-12-22', repeat_days: null, actor: 'human' }
const street: Street = { ...EMPTY, events: [LECTURE, EXAM], tasks: [SET, EGGS] }
const held = (kind: Held['kind'], id: string, day = TODAY): Held => ({ kind, id, day })
const move = (what: Held, day: string, from: number) => moveOp(street, what, { day, from }, TODAY, 'new')

test('it is written on its element and read again', () => {
  const what = held('task', '3f1c-aa')
  expect(heldFrom(heldName(what))).toEqual(what)
})

test('only what is planned and still open can be moved', () => {
  expect([canMove({ event: LECTURE }), canMove({ event: { ...EXAM, starts_at: null, ends_at: null } })]).toEqual([true, false])
  expect([canMove({ task: SET, done: false }), canMove({ task: SET, done: true })]).toEqual([true, false])
  expect([canMove({ task: { ...SET, repeat_days: '02' }, done: false }), canMove({ done: false })]).toEqual([false, false])
})

test('it stays as long as it was; a task without an hour gets one', () => {
  expect(heldOne(street, held('event', 'exam'))).toEqual({ title: 'Exam', long: 90 })
  expect(heldOne(street, held('task', 'set'))).toEqual({ title: 'Problem set', long: 90 })
  expect(heldOne(street, held('task', 'eggs'))).toEqual({ title: 'Buy eggs', long: 60 })
  expect(heldOne(street, held('task', 'gone'))).toBeNull()
})

describe('an event', () => {
  test('goes to another hour and day', () => {
    const there = { day: '2026-12-25', last_day: '2026-12-25', starts_at: '14:15', ends_at: '15:45' }
    expect(move(held('event', 'exam'), '2026-12-25', 855)).toEqual({ do: 'edit-event', id: 'exam', change: there })
  })
  test('put back where it was, nothing changes', () => {
    expect(move(held('event', 'exam'), TODAY, 600)).toBeNull()
    expect(move(held('event', 'lecture', '2026-12-28'), '2026-12-28', 600)).toBeNull()
  })
  test('a reminder stays a moment, also one day of many', () => {
    const call: CalendarEvent = { ...EXAM, id: 'call', kind: 'reminder', title: 'Call', starts_at: '17:00', ends_at: '17:00', remind: 0 }
    const pills: CalendarEvent = { ...call, id: 'pills', repeat_days: '0123456' }
    const with_ = { ...street, events: [call, pills] }
    expect(heldOne(with_, held('event', 'call'))).toEqual({ title: 'Call', long: 30 })
    const put = (id: string) => moveOp(with_, held('event', id), { day: TODAY, from: 1080 }, TODAY, 'new')
    expect(put('call')).toMatchObject({ change: { starts_at: '18:00', ends_at: '18:00' } })
    expect(put('pills')).toMatchObject({ instead: { kind: 'reminder', starts_at: '18:00', ends_at: '18:00', repeat_days: null, remind: 0 } })
  })
  test('after midnight it is on the next date', () => {
    expect(move(held('event', 'exam'), TODAY, 1470)).toMatchObject({ change: { day: '2026-12-24', starts_at: '00:30', ends_at: '02:00' } })
  })
  test('of a series only that day moves', () => {
    const op = move(held('event', 'lecture', '2026-12-28'), '2026-12-29', 660)
    if (!op) throw new Error('it did not move')
    const events = apply(street, op).events
    expect(events.find(({ id }) => id === 'lecture')).toMatchObject({ repeat_days: '02', skip: '2026-12-09 2026-12-28' })
    expect(events.find(({ id }) => id === 'new')).toMatchObject({
      ...{ title: 'DSA lecture', day: '2026-12-29', last_day: '2026-12-29', starts_at: '11:00', ends_at: '12:30' },
      ...{ repeat_days: null, until: null, skip: null, place: 'Hall 2', label: 'College', remind: 10 },
    })
  })
})

describe('a task', () => {
  test('from yesterday is planned for an hour', () => {
    const change = { due: '2026-12-24', starts_at: '09:00', ends_at: '10:00' }
    expect(move(held('task', 'eggs'), '2026-12-24', 540)).toEqual({ do: 'edit-task', id: 'eggs', change })
  })
  test('goes by the day that ends at 04:00', () => {
    expect(move(held('task', 'set'), TODAY, 1470)).toMatchObject({ change: { due: TODAY, starts_at: '00:30' } })
    expect(move(held('task', 'set'), '2026-12-25', 60)).toMatchObject({ change: { due: '2026-12-24', starts_at: '01:00' } })
  })
  test('is not planned for a day that is over, nor again where it is', () => {
    expect(move(held('task', 'set'), '2026-12-22', 540)).toBeNull()
    expect(move(held('task', 'set'), TODAY, 1020)).toBeNull()
  })
})

describe('a planned meal', () => {
  const planned_meals = [{ id: 'rajma', day: TODAY, at: '13:00', text: 'Rajma rice', actor: 'human' }]
  const put = (day: string, from: number) => moveOp({ ...EMPTY, planned_meals }, held('meal', 'rajma'), { day, from }, TODAY, 'new')
  test('moves to another hour, by the day that ends at 04:00', () => {
    expect(heldFrom(heldName(held('meal', 'rajma')))).toEqual(held('meal', 'rajma'))
    expect(put('2026-12-25', 1200)).toEqual({ do: 'edit-plan', id: 'rajma', change: { day: '2026-12-25', at: '20:00' } })
    expect(put('2026-12-25', 60)).toMatchObject({ change: { day: '2026-12-24', at: '01:00' } })
    expect([put(TODAY, 780), put('2026-12-22', 780)]).toEqual([null, null])
  })
})

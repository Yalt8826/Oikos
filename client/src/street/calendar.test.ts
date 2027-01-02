import { describe, expect, test } from 'vitest'
import * as calendar from './calendar'
import { joined } from './sessions'
import { addMonths, minutesOn, monthTitle } from './days'
import { apply, EMPTY, type CalendarEvent, type Street } from './ops'
import { nextOn } from './series'

const TODAY = '2026-12-23' // a Wednesday
const event = (id: string, more: Partial<CalendarEvent> = {}): CalendarEvent => ({
  ...{ id, title: id, day: TODAY, last_day: more.day ?? TODAY, starts_at: null, ends_at: null },
  ...{ repeat_days: null, until: null, place: '', label: '', actor: 'human', ...more },
})
const at = (starts_at: string, ends_at: string) => ({ starts_at, ends_at })
const with_ = (more: Partial<Street>): Street => ({ ...EMPTY, ...more })

describe('the month', () => {
  test.each([
    ['2026-12-23', '2026-11-30', '2027-01-03', 35],
    ['2027-02-10', '2027-02-01', '2027-02-28', 28], // begins on a Monday and has four weeks
    ['2026-08-01', '2026-07-27', '2026-09-06', 42],
  ])('%s: whole weeks from %s to %s', (day, first, last, count) => {
    const grid = calendar.monthGrid(day)
    expect([grid[0], grid.at(-1), grid.length]).toEqual([first, last, count])
  })
  test('turning it goes over the end of a year', () => {
    expect([addMonths('2026-12-31', 1), addMonths('2026-01-31', -1), addMonths('2026-03-31', -1)]).toEqual([
      '2027-01-01',
      '2025-12-01',
      '2026-02-01',
    ])
    expect([monthTitle('2026-01-05', TODAY), monthTitle('2027-01-05', TODAY)]).toEqual(['January', 'Jan 2027'])
  })
})

describe('events', () => {
  const lecture = event('lecture', { day: '2026-12-21', repeat_days: '24', until: '2027-01-29', ...at('10:00', '11:00') })
  const trip = event('trip', { day: '2026-12-31', last_day: '2027-01-02' })
  const run = event('run', { day: '2027-01-01', ...at('06:00', '07:00') })
  const street = with_({ events: [lecture, trip, run] })

  // The same days as in server/tests/test_events.py
  test.each([
    ['2026-12-18', []],
    ['2026-12-21', []],
    [TODAY, ['lecture']],
    ['2027-01-01', ['trip', 'run', 'lecture']],
    ['2027-01-02', ['trip']],
    ['2027-01-29', ['lecture']],
    ['2027-02-03', []],
  ])('on %s: %j', (day, names) => {
    expect(calendar.eventsOn(street, day).map(({ id }) => id)).toEqual(names)
  })
  test('the next time one takes place', () => {
    expect(nextOn(lecture, '2026-12-01')).toBe(TODAY)
    expect(nextOn(lecture, '2026-12-24')).toBe('2026-12-25')
    expect(nextOn(lecture, '2027-01-30')).toBeUndefined()
    expect(nextOn(trip, '2027-01-01')).toBe('2027-01-01') // it goes on
    expect(nextOn(trip, '2027-01-03')).toBeUndefined()
  })
  test('a reminder is as long as its name needs', () => {
    const call = event('call', { kind: 'reminder', ...at('17:00', '17:00') })
    const [block] = calendar.blocksOn({ events: [call], activities: [], tasks: [], sessions: [] }, TODAY, new Date())
    expect(block).toMatchObject({ from: 1020, to: 1044 })
  })
  test('birthdays are found by that word, and anything by its notes', () => {
    const ana = event('Ana', { kind: 'birthday', day: '1999-03-14', repeat_days: 'year', born: 1999 })
    const seminar = event('Seminar', { notes: 'https://meet.google.com/abc' })
    const found = (words: string) => calendar.findIn(with_({ events: [ana, seminar] }), words, TODAY).coming.map(({ key, day }) => [key, day])
    expect(found('birthday')).toEqual([['Ana', '2027-03-14']])
    expect(found('meet.google')).toEqual([['Seminar', TODAY]])
    expect(found('event')).toEqual([])
  })
  test('found once each: the next first, then the last of those over', () => {
    const over = event('Old lecture', { day: '2026-08-03', repeat_days: '02', until: '2026-11-26' })
    const found = calendar.findIn(with_({ events: [over, trip, { ...lecture, title: 'New lecture' }] }), ' LECTURE ', '2026-12-24')
    expect(found.coming.map(({ key, day }) => [key, day])).toEqual([['lecture', '2026-12-25']])
    expect(found.earlier.map(({ key, day }) => [key, day])).toEqual([['Old lecture', '2026-11-25']])
  })
  test('past midnight', () => {
    expect(calendar.hoursOf(at('22:10', '06:30'))).toEqual({ from: 1330, to: 1830 })
    expect(calendar.clockAt(1830)).toBe('06:30')
    expect(minutesOn(TODAY, new Date(2026, 11, 24, 1, 30))).toBe(1530)
  })
  test('labels, the most used first', () => {
    const labels = ['Personal', 'College', '', 'College'].map((label, n) => event(String(n), { label }))
    expect(calendar.labelsIn(labels)).toEqual(['College', 'Personal'])
  })
})

describe('tasks on a day', () => {
  const task = (id: string, due: string, repeat_days: string | null = null) => ({ id, subject: id, due, repeat_days, actor: 'human' })
  const street = with_({
    tasks: [task('read', '2026-12-01', '0123456'), task('eggs', '2026-12-22'), task('rent', '2027-01-02'), task('bus', '2026-12-21')],
    done: [
      { task_id: 'read', day: '2026-12-21' },
      { task_id: 'bus', day: '2026-12-21' },
    ],
  })
  const on = (day: string, past: calendar.Past = new Map()) =>
    calendar.tasksOn(street, past, day, TODAY).map(({ id, done }) => `${id}${done ? ' done' : ''}`)

  test('done ones on the day they were done, open ones today, coming ones on their day', () => {
    expect(on('2026-12-21')).toEqual(['read done', 'bus done'])
    expect(on('2026-12-22')).toEqual([]) // eggs were due then, and wait today
    expect(on(TODAY)).toEqual(['read', 'eggs'])
    expect(on('2027-01-02')).toEqual(['read', 'rent'])
  })
  test('of long ago only what was fetched', () => {
    expect(on('2026-10-05')).toEqual([])
    const done = [{ day: '2026-10-05', task_id: 'gone', subject: 'Return library books' }]
    expect(on('2026-10-05', new Map([['2026-10-05', { done, sessions: [] }]]))).toEqual(['gone done'])
  })
})

describe('by the clock', () => {
  const lanes = (...spans: [number, number][]) =>
    calendar.sideBySide(spans.map(([from, to]) => ({ from, to }))).map(({ lane, lanes }) => `${lane + 1}/${lanes}`)
  test('what overlaps lies side by side, and nothing else gets narrower', () => {
    expect(lanes([600, 660], [660, 720])).toEqual(['1/1', '1/1'])
    expect(lanes([600, 700], [660, 720], [710, 760], [800, 860])).toEqual(['1/2', '2/2', '1/2', '1/1'])
    expect(lanes([600, 605], [610, 640])).toEqual(['1/2', '2/2']) // the first is drawn longer than it was
  })
  test('the usual hours, and more only when something needs them', () => {
    expect(calendar.hoursShown([])).toEqual({ first: 8, last: 22 })
    expect(calendar.hoursShown([{ from: 350, to: 400 }, { from: 1470, to: 1515 }])).toEqual({ first: 5, last: 26 })
    expect(calendar.hoursShown([{ from: 1320, to: 2800 }])).toEqual({ first: 8, last: 30 })
  })

  const task = { id: 'set', subject: 'Problem set', due: TODAY, repeat_days: null, starts_at: '17:00', ends_at: '18:30', actor: 'human' }
  const daily = { ...task, id: 'read', repeat_days: '0123456', due: '2026-12-01', starts_at: '00:30', ends_at: '01:00' }
  test('a task is planned on its own day, and has no hour once it is carried over', () => {
    expect(calendar.planOf(task, TODAY)).toEqual({ from: 1020, to: 1110 })
    expect(calendar.planOf(task, '2026-12-24')).toBeNull()
    expect(calendar.planOf({ ...task, starts_at: null, ends_at: null }, TODAY)).toBeNull()
    expect(calendar.planOf({ id: 'old', subject: 'Kept before', due: TODAY, repeat_days: null, actor: 'human' }, TODAY)).toBeNull()
  })
  test('one after midnight is late that night', () => {
    expect(calendar.planOf(daily, TODAY)).toEqual({ from: 1470, to: 1500 })
    expect(calendar.planOf(daily, '2026-11-30')).toBeNull() // before it began
  })
  test('work on a planned task lies inside its plan, and other work beside it', () => {
    const session = (id: string, task_id: string, from: number, to: number): calendar.Worked => ({
      ...{ id, task_id, day: TODAY, subject: task_id },
      started_at: new Date(2026, 11, 23, 0, from).toISOString(),
      ended_at: new Date(2026, 11, 23, 0, to).toISOString(),
    })
    const sessions = [session('in time', 'set', 1025, 1120), session('at noon', 'set', 720, 750), session('else', 'read', 1030, 1060)]
    const tasks = [{ id: 'set', subject: 'Problem set', done: false, task }]
    const blocks = calendar.blocksOn({ events: [], activities: [], tasks, sessions: joined(sessions) }, TODAY, new Date())
    expect(blocks.map(({ key, lane, lanes, isInside, isCovered }) => [key, `${lane + 1}/${lanes}`, isInside ?? isCovered])).toEqual([
      ['at noon', '1/1', false],
      ['set', '1/2', true],
      ['in time', '1/2', true],
      ['else', '2/2', false],
    ])
  })
})

test('a session with rounds is one block, as long as from the first to the last, and says how much of it was work', () => {
  const at = (hour: number, minute: number) => new Date(2026, 11, 23, hour, minute).toISOString()
  const row = (id: string, from: [number, number], to: [number, number] | null, first_id: string | null = 'one') => ({
    ...{ id, first_id, task_id: 'dsa', subtask_id: null, day: TODAY, note: '', actor: 'human' },
    ...{ started_at: at(...from), ended_at: to && at(...to) },
  })
  const street = with_({
    tasks: [{ id: 'dsa', subject: 'DSA', due: TODAY, repeat_days: null, actor: 'human' }],
    sessions: [row('one', [10, 0], [10, 25], null), row('two', [10, 30], [10, 55]), row('three', [11, 0], null)],
  })
  const sessions = calendar.sessionsOn(street, new Map(), TODAY, TODAY)
  const blocks = calendar.blocksOn({ events: [], activities: [], tasks: [], sessions }, TODAY, new Date(2026, 11, 23, 11, 10))
  expect(blocks).toMatchObject([{ key: 'one', from: 600, to: 670, about: '1 h' }])
  expect(calendar.workedOn(sessions)).toBe('50 min') // what runs is not counted yet, but its rounds that are over are
  // Long ago, as the server tells it.
  const then = street.sessions.map((session) => ({ ...session, ended_at: session.ended_at ?? at(11, 25), day: '2026-10-05', subject: 'DSA' }))
  const past = new Map([['2026-10-05', { done: [], sessions: then }]])
  expect(calendar.sessionsOn(street, past, '2026-10-05', TODAY)).toMatchObject([{ id: 'one', rounds: [{}, {}, {}] }])
})

describe('work on a subtask', () => {
  const session = (id: string, subtask_id: string | null, minutes: number) => ({
    ...{ id, task_id: 'dsa', subtask_id, day: TODAY, note: '', actor: 'human' },
    ...{ started_at: '2026-12-23T09:00:00Z', ended_at: `2026-12-23T09:${minutes}:00Z` },
  })
  const step = (id: string, name: string) => ({ id, task_id: 'dsa', name, done_on: null, actor: 'human' })
  const street = with_({
    tasks: [{ id: 'dsa', subject: 'DSA', due: TODAY, repeat_days: null, actor: 'human' }],
    subtasks: [step('trees', 'Trees'), step('graphs', 'Graphs')],
    sessions: [session('a', 'trees', 20), session('b', 'graphs', 30), session('c', 'trees', 10), session('d', null, 15), session('e', 'deleted', 15)],
  })
  const sessions = calendar.sessionsOn(street, new Map(), TODAY, TODAY)
  test('has its name beside that of the task', () => {
    const blocks = calendar.blocksOn({ events: [], activities: [], tasks: [], sessions }, TODAY, new Date())
    expect(Object.fromEntries(blocks.map(({ key, title, part }) => [key, [title, part]]))).toEqual({
      ...{ a: ['DSA', 'Trees'], b: ['DSA', 'Graphs'], c: ['DSA', 'Trees'] },
      ...{ d: ['DSA', undefined], e: ['DSA', undefined] },
    })
  })
  test('is added up with each name once', () => {
    expect(calendar.workedOnParts(sessions.slice(0, 3), 'dsa')).toBe('1 h on Trees, Graphs')
    expect(calendar.workedOnParts(sessions, 'dsa')).toBe('1 h 30 min, 1 h of it on Trees, Graphs')
    expect(calendar.workedOnParts(sessions.slice(3), 'dsa')).toBe('30 min')
    expect(calendar.workedOnParts(sessions, 'other')).toBe('')
  })
  test('puts its task on the day, also when it was not finished then', () => {
    const others = calendar.alsoWorkedOn(street, [], sessions)
    expect(others).toMatchObject([{ id: 'dsa', subject: 'DSA', done: false }])
    expect(calendar.alsoWorkedOn(street, others, sessions)).toEqual([])
    const deleted = calendar.sessionsOn({ ...street, tasks: [] }, new Map(), TODAY, TODAY)
    expect(calendar.alsoWorkedOn(street, [], deleted)).toEqual([])
  })
})

describe('planned meals', () => {
  const plan = (id: string, day: string, at: string | null = null) => ({ id, day, at, text: id, actor: 'human' })
  const friday = '2026-12-25'
  const planned_meals = [plan('Curd', friday), plan('Maggi', friday, '00:30'), plan('Dal', friday, '20:00'), plan('Poha', '2026-12-22'), plan('Dosa', TODAY)]
  const street = with_({ planned_meals })

  test('of a day by the clock, with those after midnight late and those without an hour last', () => {
    expect(calendar.plannedOn(street, friday, TODAY).map(({ id }) => id)).toEqual(['Dal', 'Maggi', 'Curd'])
    expect(calendar.plannedOn(street, '2026-12-22', TODAY)).toEqual([]) // it was not eaten
    expect(calendar.plannedFrom(street, TODAY).map(({ id }) => id)).toEqual(['Dosa', 'Dal', 'Maggi', 'Curd'])
  })
  test('are in the list, and found by a word', () => {
    expect(calendar.comingUp(street, TODAY, 14).map(({ day, rows }) => [day, rows.length])).toEqual([[TODAY, 1], [friday, 3]])
    expect(calendar.findIn(street, 'maggi', TODAY).coming).toMatchObject([{ day: friday, plan: { id: 'Maggi' } }])
    expect(calendar.findIn(street, 'poha', TODAY)).toEqual({ coming: [], earlier: [] })
  })
  test('one that is eaten is a meal, once', () => {
    const eat = { do: 'eat-plan', id: 'Dosa', day: TODAY, at: '2026-12-23T07:40:00Z' } as const
    const after = apply(apply(street, eat), eat)
    expect(after.planned_meals).toHaveLength(4)
    expect(after.meals).toMatchObject([{ id: 'Dosa', text: 'Dosa', day: TODAY, kcal: null, counted_by: null }])
  })
})

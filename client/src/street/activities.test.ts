import { expect, test } from 'vitest'
import { activitiesOn, habitFor, kindOf, lastOf, timeIn } from './activities'
import { findIn } from './calendar'
import { apply, EMPTY, type Activity, type Habit, type Street } from './ops'

const activity = (id: string, title: string, day: string, hours: [string, string] | [] = [], more: Partial<Activity> = {}): Activity => ({
  ...{ id, title, day, kind: 'played', starts_at: hours[0] ?? null, ends_at: hours[1] ?? null, place: '', habit_id: null, actor: 'human', ...more },
})
const ALL = [
  activity('dune', 'Dune', '2026-12-23', ['23:00', '01:30'], { kind: 'watched', place: 'PVR' }),
  activity('ring', 'Elden Ring', '2026-12-23', ['18:00', '18:45']),
  activity('walk', 'Walk', '2026-12-23', [], { kind: 'other' }),
  activity('ring-2', 'elden ring', '2026-12-20', ['10:00', '11:00']),
  activity('hades', 'Hades', '2026-12-21'),
]

test('those of a day by the clock, and how long they were, past midnight too', () => {
  const day = activitiesOn({ activities: ALL }, '2026-12-23')
  expect(day.map(({ id }) => id)).toEqual(['walk', 'ring', 'dune'])
  expect(timeIn(day)).toBe('3 h 15 min')
  expect(timeIn(day.slice(0, 1))).toBe('')
})

test('to be logged again: each name once, the last first', () => {
  expect(lastOf(ALL, 'played').map(({ id }) => id)).toEqual(['ring', 'hades'])
  expect(kindOf(ALL, ' DUNE ')).toBe('watched')
  expect(kindOf(ALL, 'Gym')).toBeUndefined()
})

test('found by a word, each time it was done', () => {
  const { coming, earlier } = findIn({ ...EMPTY, activities: ALL }, 'elden', '2026-12-23')
  expect([coming, earlier].map((found) => found.map(({ key }) => key))).toEqual([['ring'], ['ring-2']])
})

const habit = (id: string, name: string): Habit => ({ id, name, per_week: 4, task_id: null, position: 0, actor: 'human', days: [] })
const [GYM, WALK] = [habit('gym', 'Gym'), habit('walk', 'Walk')]
const WEDNESDAY = '2026-12-23'
const TUESDAY = '2026-12-22'

test('the habit it counts for: as last time, or the one of the same name', () => {
  const before = [activity('1', 'Leg day', TUESDAY, [], { habit_id: 'gym' }), activity('2', 'Run', TUESDAY, [], { habit_id: 'gone' })]
  const names = ['leg day ', 'GYM', 'Run', 'Dune']
  expect(names.map((name) => habitFor(before, [GYM, WALK], name))).toEqual(['gym', 'gym', null, null])
})

// The same as test_activities.py on the server.
const start: Street = { ...EMPTY, habits: [GYM, WALK] }
const gym = (id: string, hours: [string, string] | [] = [], day = WEDNESDAY) => {
  return { do: 'add-activity', activity: activity(id, 'Gym', day, hours, { habit_id: 'gym' }) } as const
}
const ticked = (street: Street) => street.habits.map(({ days }) => days)

test('it ticks its habit and takes the tick along', () => {
  let street = apply(start, gym('a'))
  expect(ticked(street)).toEqual([[WEDNESDAY], []])
  street = apply(street, { do: 'edit-activity', id: 'a', change: { day: TUESDAY, habit_id: 'walk' } })
  expect(ticked(street)).toEqual([[], [TUESDAY]])
  expect(ticked(apply(street, { do: 'delete-activity', id: 'a' }))).toEqual([[], []])
})

test('the tick stays while another one counts for that day, and one unticked by hand is left alone', () => {
  const both = apply(apply(start, gym('a')), gym('b'))
  expect(ticked(apply(both, { do: 'delete-activity', id: 'b' }))[0]).toEqual([WEDNESDAY])
  const unticked = apply(both, { do: 'tick-habit', id: 'gym', day: WEDNESDAY, on: false })
  expect(ticked(apply(unticked, { do: 'edit-activity', id: 'a', change: { place: 'Cult' } }))[0]).toEqual([])
})

test('after midnight it counts for the evening before, until that day was ended', () => {
  const late = gym('a', ['00:10', '01:10'], '2026-12-24')
  expect(ticked(apply(start, late))[0]).toEqual([WEDNESDAY])
  const ended = { ...start, day_ends: [{ day: WEDNESDAY, ended_at: new Date(2026, 11, 24, 0, 5).toISOString() }] }
  expect(ticked(apply(ended, late))[0]).toEqual(['2026-12-24'])
})

test('a habit that follows a task has one tick with it', () => {
  const task = { id: 'task', subject: 'Gym', due: TUESDAY, repeat_days: '0123456', actor: 'human' }
  const street = apply({ ...start, tasks: [task], habits: [{ ...GYM, task_id: 'task' }] }, gym('a'))
  expect(street.done).toEqual([{ task_id: 'task', day: WEDNESDAY }])
  expect(apply(street, { do: 'delete-activity', id: 'a' }).done).toEqual([])
})

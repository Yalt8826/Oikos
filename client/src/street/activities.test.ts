import { expect, test } from 'vitest'
import { activitiesOn, kindOf, lastOf, timeIn } from './activities'
import { findIn } from './calendar'
import { EMPTY, type Activity } from './ops'

const activity = (id: string, title: string, day: string, hours: [string, string] | [] = [], more: Partial<Activity> = {}): Activity => ({
  ...{ id, title, day, kind: 'played', starts_at: hours[0] ?? null, ends_at: hours[1] ?? null, place: '', actor: 'human', ...more },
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

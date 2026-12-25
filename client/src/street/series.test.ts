import { expect, test } from 'vitest'
import { apply, EMPTY, type CalendarEvent, type EventValues } from './ops'
import { lastOn, nextOn, takesPlace, type DaysChange } from './series'

const LECTURE: CalendarEvent = {
  ...{ id: 'lecture', title: 'DSA lecture', day: '2026-12-21', last_day: '2026-12-21', starts_at: '10:00', ends_at: '11:00' },
  ...{ repeat_days: '24', until: '2027-01-29', skip: null, place: 'Hall 2', label: 'College', remind: 10, actor: 'human' },
}
const dated = (repeat_days: string, day: string, more: Partial<CalendarEvent> = {}): CalendarEvent => ({
  ...{ ...LECTURE, repeat_days, day, last_day: day, until: null, ...more },
})

// The same days as in server/tests/test_events.py
test.each([
  ['month', '2027-01-05', ['2027-01-05', '2027-02-05'], ['2026-12-05', '2027-02-06']],
  ['month', '2026-12-31', ['2027-01-31', '2027-02-28', '2027-03-31'], ['2027-03-28']],
  ['year', '2026-03-14', ['2027-03-14', '2031-03-14'], ['2025-03-14', '2027-04-14']],
  ['year', '2028-02-29', ['2029-02-28', '2032-02-29'], ['2032-02-28', '2029-03-01']],
])('every %s from %s: on %j, not on %j', (repeat, first, on, notOn) => {
  const event = dated(repeat, first)
  expect([...on, ...notOn].filter((day) => takesPlace(event, day))).toEqual(on)
})

test('the next one is found however far away, and past those left out', () => {
  expect(nextOn(dated('year', '2026-03-14'), '2026-03-15')).toBe('2027-03-14')
  expect(nextOn(dated('year', '2026-03-14', { skip: '2027-03-14 2028-03-14' }), '2026-03-15')).toBe('2029-03-14')
  expect(nextOn(dated('month', '2026-12-31', { until: '2027-02-27' }), '2027-02-01')).toBeUndefined()
  expect(lastOn(dated('month', '2026-10-31', { until: '2026-12-30' }))).toBe('2026-11-30')
  expect(lastOn({ ...LECTURE, skip: '2027-01-27 2027-01-29' })).toBe('2027-01-22')
})

const { id: _id, actor: _actor, skip: _skip, ...VALUES } = LECTURE
const change = (events: readonly CalendarEvent[], day: string, more: Partial<DaysChange> = {}) =>
  apply({ ...EMPTY, events }, { do: 'change-days', id: 'lecture', day, later: false, instead: null, ...more }).events
const instead = (more: Partial<EventValues>) => ({ id: 'instead', ...VALUES, ...more })
const LATER = instead({ day: '2026-12-25', last_day: '2026-12-25', starts_at: '12:00', ends_at: '13:00' })

// What the server answers to the same, in test_events.py
test('a day is left out, or is another event', () => {
  const [cut] = change(change([LECTURE], '2026-12-30'), '2026-12-25')
  expect(cut?.skip).toBe('2026-12-25 2026-12-30')
  const once = instead({ day: '2026-12-25', last_day: '2026-12-25', repeat_days: null, until: null, place: 'Lab 3' })
  const both = change([LECTURE], '2026-12-25', { instead: once })
  expect(both.map(({ id, skip }) => [id, skip])).toEqual([
    ['lecture', '2026-12-25'],
    ['instead', null],
  ])
  expect(change(both, '2026-12-25', { instead: once })).toEqual(both) // twice is once
})

test('from a day on it ends, or goes on as another one that leaves out the same days', () => {
  expect(change([LECTURE], '2027-01-01', { later: true })[0]?.until).toBe('2026-12-31')
  expect(change([{ ...LECTURE, until: '2026-12-26' }], '2027-01-01', { later: true })[0]?.until).toBe('2026-12-26')
  const [first, second] = change([{ ...LECTURE, skip: '2026-12-30' }], '2026-12-25', { later: true, instead: LATER })
  expect([first?.until, second?.id, second?.skip]).toEqual(['2026-12-24', 'instead', '2026-12-30'])
})

test('when no day of it is left it is gone', () => {
  expect(change([LECTURE], '2026-12-23', { later: true })).toEqual([])
  expect(change([{ ...LECTURE, until: '2026-12-24' }], '2026-12-23')).toEqual([])
  expect(change([LECTURE], '2026-12-23', { later: true, instead: LATER }).map(({ id }) => id)).toEqual(['instead'])
})

test('an event that no longer repeats leaves nothing out', () => {
  const events = [{ ...LECTURE, skip: '2026-12-25' }]
  const made = apply({ ...EMPTY, events }, { do: 'edit-event', id: 'lecture', change: { repeat_days: null, until: null } })
  expect(made.events[0]?.skip).toBeNull()
})

import { describe, expect, test } from 'vitest'
import { addDays, dateName, dayOf, momentOf, monthName, weekdayName, weekdayOf } from './days'
import { apply, EMPTY, type Habit, type Op, type Street, type Task } from './ops'
import * as views from './views'

const TODAY = '2026-12-23' // a Wednesday
const task = (id: string, more: Partial<Task> = {}): Task => ({
  id,
  subject: id,
  due: TODAY,
  repeat_days: null,
  actor: 'human',
  ...more,
})
const habit = (more: Partial<Habit> = {}): Habit => ({
  id: 'h1',
  name: 'Gym',
  per_week: 7,
  task_id: null,
  position: 0,
  actor: 'human',
  days: [],
  ...more,
})
const back = (...ago: number[]) => ago.map((n) => addDays(TODAY, -n)).sort()
const run = (street: Street, ...ops: Op[]) => ops.reduce(apply, street)

describe('the day', () => {
  test.each([
    [new Date(2026, 11, 24, 1, 30), '2026-12-23'],
    [new Date(2026, 11, 24, 3, 59), '2026-12-23'],
    [new Date(2026, 11, 24, 4, 0), '2026-12-24'],
    [new Date(2027, 0, 1, 0, 5), '2026-12-31'],
  ])('%s belongs to %s', (now, day) => expect(dayOf(now, [])).toBe(day))

  test.each([
    ['2026-12-23', '16:40', new Date(2026, 11, 23, 16, 40)],
    ['2026-12-23', '01:30', new Date(2026, 11, 24, 1, 30)],
    ['2026-12-31', '03:59', new Date(2027, 0, 1, 3, 59)],
    ['2026-12-23', '04:00', new Date(2026, 11, 23, 4, 0)],
    // The 22nd was ended by hand at 01:10, so this day had two such hours; the early one is meant.
    ['2026-12-23', '01:20', new Date(2026, 11, 23, 1, 20)],
    ['2026-12-23', '01:05', new Date(2026, 11, 24, 1, 5)],
  ])('on %s at %s', (day, clock, at) => {
    const ends = clock.startsWith('01:') && clock !== '01:30' ? [{ day: '2026-12-22', ended_at: new Date(2026, 11, 23, 1, 10).toISOString() }] : []
    expect(momentOf(day, clock, ends)).toEqual(at)
  })

  test('names and weekdays', () => {
    expect([weekdayName(TODAY), dateName(TODAY), monthName('2026-09-01')]).toEqual(['Wednesday', '23 December', 'Sep'])
    expect([weekdayOf('2026-12-21'), weekdayOf('2026-12-27')]).toEqual([0, 6])
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('the lists', () => {
  const names = (street: Street) => views.tasksToday(street, TODAY).map(({ task }) => task.id)

  test('one-time tasks carry over until done, and stay on the day they were done', () => {
    const street: Street = {
      ...EMPTY,
      tasks: [task('late', { due: '2026-12-20' }), task('now'), task('done-before'), task('future', { due: '2026-12-24' })],
      done: [{ task_id: 'done-before', day: '2026-12-22' }],
    }
    expect(names(street)).toEqual(['now', 'late'])
    expect(views.tasksToday(street, TODAY)[1]?.carriedFrom).toBe('2026-12-20')
    const ticked = apply(street, { do: 'tick-task', id: 'late', day: TODAY, on: true })
    expect(views.tasksToday(ticked, TODAY)[1]).toMatchObject({ done: true, carriedFrom: '2026-12-20' })
    expect(views.tasksToday(ticked, '2026-12-24').map(({ task }) => task.id)).toEqual(['future', 'now'])
  })

  test('repeating tasks fall on their weekdays, never before their first day, and never carry over', () => {
    const street = { ...EMPTY, tasks: [task('mwf', { due: '2026-12-01', repeat_days: '024' }), task('new', { due: '2026-12-24', repeat_days: '0123456' })] }
    expect(names(street)).toEqual(['mwf'])
    expect(views.tasksToday(street, '2026-12-24').map(({ task }) => task.id)).toEqual(['new'])
    expect(views.tasksTomorrow(street, TODAY).map(({ id }) => id)).toEqual(['new'])
  })

  test('every task is on one of the three lists, so all can be found', () => {
    const street: Street = {
      ...EMPTY,
      tasks: [
        task('today'),
        task('tomorrow', { due: '2026-12-24' }),
        task('new-year', { due: '2027-01-01' }),
        task('sundays', { due: '2026-12-01', repeat_days: '6' }),
        task('from-next-week', { due: '2026-12-29', repeat_days: '0' }),
      ],
    }
    expect(views.tasksTomorrow(street, TODAY).map(({ id }) => id)).toEqual(['tomorrow'])
    expect(views.tasksLater(street, TODAY).map(({ task, day }) => [task.id, day])).toEqual([
      ['sundays', '2026-12-27'],
      ['new-year', '2027-01-01'],
      ['from-next-week', '2027-01-04'],
    ])
  })
})

describe('streaks', () => {
  const line = (more: Partial<Habit>) => views.streakLine(habit(more), TODAY)

  test('seven a week counts days, and today only counts once it is ticked', () => {
    expect(line({ days: back(0, 1, 2) })).toBe('3 days running')
    expect(line({ days: back(0) })).toBe('1 day running')
    expect(line({ days: back(1, 2, 3, 4, 5) })).toBe('5 days, tick to keep it')
    expect(line({ days: back(2, 3) })).toBe('Not yet today')
  })

  test('fewer a week counts weeks that reached the target; a rest day costs nothing', () => {
    const lastTwoWeeks = ['2026-12-14', '2026-12-16', '2026-12-19', '2026-12-08', '2026-12-10', '2026-12-13']
    expect(line({ per_week: 3, days: lastTwoWeeks })).toBe('0 of 3, 2 weeks running')
    expect(line({ per_week: 3, days: [...lastTwoWeeks, ...back(0, 1, 2)] })).toBe('3 of 3, 3 weeks running')
    expect(line({ per_week: 4, days: lastTwoWeeks })).toBe('0 of 4 this week')
  })

  test('set days: another day counts too, and between them the next one is named', () => {
    const gym = { per_week: 3, repeat_days: '034' } // Mon, Thu, Fri; today is Wednesday
    expect(line({ ...gym, days: back(1) })).toBe('1 of 3, next on Thursday')
    expect(line({ ...gym, days: back(0, 1) })).toBe('2 of 3 this week')
    expect(line({ ...gym, repeat_days: '012', days: back(2) })).toBe('1 of 3 this week') // it is one of them
    expect(line({ ...gym, repeat_days: '01', per_week: 2, days: back(2) })).toBe('1 of 2 this week') // none is left
    expect(line({ ...gym, per_week: 2, repeat_days: '04', days: back(1, 2) })).toBe('2 of 2, 1 week running') // enough
  })

  test('a day has the habits meant for it, and what was ticked all the same', () => {
    const [any, friday] = [habit(), habit({ id: 'h2', repeat_days: '4' })]
    const names = (habits: Habit[], day = TODAY) => views.habitsFor(habits, day).map(({ id }) => id)
    expect(names([any, friday])).toEqual(['h1'])
    expect(names([any, friday], '2026-12-25')).toEqual(['h1', 'h2'])
    expect(names([any, { ...friday, days: [TODAY] }])).toEqual(['h1', 'h2'])
    expect(views.habitsLine([any, friday], TODAY)).toBe('0 of 1 ticked today')
    expect(views.habitsLine([friday], TODAY)).toBe('None for today')
  })

  test('the summary names two habits and counts more', () => {
    const gym = habit({ days: [TODAY] })
    const reading = habit({ id: 'h2', name: 'Reading' })
    expect(views.habitsLine([], TODAY)).toBe('No habits yet')
    expect(views.habitsLine([gym, reading, reading], TODAY)).toBe('1 of 3 ticked today')
    expect(views.habitsLine([gym, gym], TODAY)).toBe('All ticked today')
  })
})

test('squares end today, with the days to come left out', () => {
  const weeks = views.weeksOf(habit({ days: back(0, 2, 7) }), TODAY, 2)
  expect(weeks).toEqual([
    [false, false, true, false, false, false, false],
    [true, false, true, null, null, null, null],
  ])
  const planned = views.weeksOf(habit({ repeat_days: '0246' }), TODAY, 2)
  expect(planned[1]).toEqual([false, false, false, null, 'planned', null, 'planned'])
  expect(views.monthsOf(TODAY, 26).map(({ label }) => label)).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
  expect(views.weekLabels(TODAY, 3).map(({ label }) => label)).toEqual(['7 Dec', '14 Dec', 'This week'])
})

test('days and repeats in words', () => {
  const repeats = ['0123456', '01234', '024', '6'].map(views.repeats)
  expect(repeats).toEqual(['Every day', 'Weekdays', 'Mon, Wed, Fri', 'Every Sunday'])
  const words = ['2026-12-22', '2026-12-24', '2026-12-20', '2026-12-27', '2026-12-10'].map((day) => views.dayFrom(day, TODAY))
  expect(words).toEqual(['yesterday', 'tomorrow', 'Sunday', 'Sunday', '10 December'])
})

describe('changes made on the phone match what the server does', () => {
  const read = task('read', { repeat_days: '0123456', due: '2026-12-01' })
  const linked: Street = { ...EMPTY, tasks: [read], habits: [habit({ task_id: 'read' })] }

  test('one tick for a task and its habit, from either side, sent twice or not', () => {
    for (const id of [{ do: 'tick-task', id: 'read' }, { do: 'tick-habit', id: 'h1' }] as const) {
      const on: Op = { ...id, day: TODAY, on: true }
      const ticked = run(linked, on, on)
      expect(ticked.done).toEqual([{ task_id: 'read', day: TODAY }])
      expect(ticked.habits[0]?.days).toEqual([TODAY])
      const off = run(ticked, { ...on, on: false })
      expect([off.done, off.habits[0]?.days]).toEqual([[], []])
    }
  })

  test('a deleted or one-time task lets go of its habit, which keeps its days', () => {
    const ticked = run(linked, { do: 'tick-task', id: 'read', day: TODAY, on: true })
    const ends: Op[] = [
      { do: 'delete-task', id: 'read' },
      { do: 'edit-task', id: 'read', change: { repeat_days: null } },
    ]
    for (const op of ends) expect(run(ticked, op).habits[0]).toMatchObject({ task_id: null, days: [TODAY] })
  })

  test('linking a task ticks the days it was done', () => {
    const street: Street = { ...linked, habits: [habit({ days: ['2026-12-20'] })], done: [{ task_id: 'read', day: TODAY }] }
    const now = run(street, { do: 'edit-habit', id: 'h1', change: { task_id: 'read' } })
    expect(now.habits[0]?.days).toEqual(['2026-12-20', TODAY])
  })

  test('a habit gives up its set days for a task', () => {
    const street: Street = { ...linked, habits: [habit({ per_week: 3, repeat_days: '024' })] }
    const now = run(street, { do: 'edit-habit', id: 'h1', change: { task_id: 'read' } })
    expect(now.habits[0]).toMatchObject({ per_week: 3, repeat_days: null, task_id: 'read' })
  })

  test('a one-time task is done once, and adding twice adds once', () => {
    const add: Op = { do: 'add-task', task: { id: 'eggs', subject: 'Buy eggs', due: TODAY, repeat_days: null } }
    const street = run(EMPTY, add, add, { do: 'tick-task', id: 'eggs', day: '2026-12-22', on: true }, { do: 'tick-task', id: 'eggs', day: TODAY, on: true })
    expect(street.tasks).toHaveLength(1)
    expect(street.done).toEqual([{ task_id: 'eggs', day: '2026-12-22' }])
  })
})

test('all tasks: by due day, repeating with their next day, finished ones newest first', () => {
  const street: Street = {
    ...EMPTY,
    tasks: [
      task('card', { due: '2027-01-01' }),
      task('eggs', { due: '2026-12-20' }),
      task('plants', { repeat_days: '6' }),
      task('read', { repeat_days: '0123456', due: '2026-12-01' }),
      task('form', { due: '2026-12-18' }),
      task('lamp', { due: '2026-12-22' }),
      task('bank'),
    ],
    done: [
      { task_id: 'form', day: '2026-12-19' },
      { task_id: 'lamp', day: '2026-12-22' },
      { task_id: 'bank', day: TODAY },
    ],
  }
  const { once, repeating, finished } = views.allTasks(street, TODAY)
  expect(once.map(({ task: { id }, done }) => [id, done])).toEqual([['eggs', false], ['bank', true], ['card', false]])
  expect(repeating.map(({ task: { id }, day }) => [id, day])).toEqual([['plants', '2026-12-27'], ['read', TODAY]])
  expect(finished.map(({ task: { id } }) => id)).toEqual(['lamp', 'form'])
  expect(views.tasksLine(street, TODAY)).toBe('2 to do, 2 repeating')
  expect(views.tasksLine(EMPTY, TODAY)).toBe('Nothing to do')
})

import { describe, expect, test } from 'vitest'
import { apply, EMPTY, type Op, type Street } from './ops'
import { joined } from './sessions'
import { cut, endOf, fateOf, goOn, isHome, standsAt, turnNow, workOf, type Pomodoro } from './pomodoro'

const DAY = '2026-12-23'
const at = (clock: string) => `${DAY}T${clock}:00Z`
const ms = (clock: string) => Date.parse(at(clock))
const READ = { id: 'read', subject: 'Read 30 pages', due: DAY, repeat_days: '0123456', actor: 'human' }

/** Four rounds of 25 minutes from 10:00, with breaks of 5. */
const BEGUN: Pomodoro = {
  focus: 25, rest: 5, rounds: 4, task_id: 'read', ids: ['one', 'two', 'three', 'four'], round: 1, resting: false, since: at('10:00'),
}
const begin = (id: string, clock: string, task_id = 'read', subtask_id: string | null = null): Op => ({
  do: 'start-session', session: { id, task_id, subtask_id, day: DAY, started_at: at(clock) },
})
const STREET = apply({ ...EMPTY, tasks: [READ] }, begin('one', '10:00', 'read', 'step-5'))
const all = (street: Street, ops: Op[]) => ops.reduce(apply, street)
const times = (street: Street) =>
  street.sessions.map(({ id, started_at, ended_at }) => [id, started_at.slice(11, 16), ended_at?.slice(11, 16) ?? null])
const view = (street: Street, pomodoro: Pomodoro = BEGUN, ops: Op[] = []) => ({
  street: all(street, ops), pomodoro, queue: ops.map((op, n) => ({ key: String(n), op, about: '' })),
})

test('the clock alone says where it stands', () => {
  const stands = (clock: string) => {
    const { round, resting, since } = standsAt(BEGUN, ms(clock))
    return [round, resting ? 'break' : 'work', since.slice(11, 16)]
  }
  expect(stands('10:24')).toEqual([1, 'work', '10:00'])
  expect(stands('10:25')).toEqual([1, 'break', '10:25'])
  expect(stands('10:30')).toEqual([2, 'work', '10:30'])
  expect(stands('11:40')).toEqual([4, 'work', '11:30'])
  expect(stands('23:00')).toEqual([4, 'break', '11:55'])
  const home = standsAt(BEGUN, ms('23:00'))
  expect([isHome(home), endOf(home)]).toEqual([true, null])
})

test('a night in a pocket: every round is there with its own time, and the breaks count for nothing', () => {
  const { pomodoro, ops } = goOn(BEGUN, STREET, ms('23:00'))
  const street = all(STREET, ops)
  expect(times(street)).toEqual([
    ['one', '10:00', '10:25'], ['two', '10:30', '10:55'], ['three', '11:00', '11:25'], ['four', '11:30', '11:55'],
  ])
  expect(street.sessions.map(({ subtask_id }) => subtask_id)).toEqual(Array(4).fill('step-5'))
  expect(street.sessions.map(({ first_id }) => first_id)).toEqual([undefined, 'one', 'one', 'one'])
  expect(joined(street.sessions)).toHaveLength(1)
  expect(isHome(pomodoro)).toBe(true)
  expect(goOn(pomodoro, street, ms('23:30')).ops).toEqual([])
})

test('the next round is for the step that the last one was moved to', () => {
  const moved = apply(STREET, { do: 'edit-session', id: 'one', change: { subtask_id: 'step-6' } })
  expect(goOn(BEGUN, moved, ms('10:31')).street.sessions.at(-1)).toMatchObject({ id: 'two', subtask_id: 'step-6' })
})

test('a round after midnight counts for the evening before, and one after 04:00 for the new day', () => {
  // 03:50 in India
  const late = { ...BEGUN, since: '2026-12-22T22:20:00Z' }
  const street = apply({ ...EMPTY, tasks: [READ] }, begin('one', '00:00'))
  const { sessions } = goOn(late, street, Date.parse('2026-12-22T22:51:00Z')).street
  expect(sessions.at(-1)).toMatchObject({ id: 'two', started_at: '2026-12-22T22:50:00Z', day: '2026-12-23' })
})

test('a break taken early, and one cut short', () => {
  const rest = turnNow(BEGUN, STREET, ms('10:12'))
  expect(times(rest.street)).toEqual([['one', '10:00', '10:12']])
  expect(endOf(rest.pomodoro)).toBe(ms('10:17'))
  const two = turnNow(rest.pomodoro, rest.street, ms('10:14'))
  expect(times(two.street)).toEqual([['one', '10:00', '10:12'], ['two', '10:14', null]])
  expect(two.pomodoro).toMatchObject({ round: 2, resting: false, since: at('10:14') })
})

test('a clock that was set back never makes a round end before it began', () => {
  expect(times(turnNow(BEGUN, STREET, ms('09:00')).street)).toEqual([['one', '10:00', '10:00']])
})

describe('stopped at a time', () => {
  const cutAt = (clock: string, from = BEGUN, street = STREET) => times(all(street, cut(from, street, at(clock))))
  test('in a round, that round ends there', () => expect(cutAt('10:12')).toEqual([['one', '10:00', '10:12']]))
  test('in a break, nothing is added', () => expect(cutAt('10:27')).toEqual([['one', '10:00', '10:25']]))
  test('just as the break is over, no round of no time is made', () =>
    expect(cutAt('10:30')).toEqual([['one', '10:00', '10:25']]))
  test('rounds later, those before it are complete', () =>
    expect(cutAt('10:40')).toEqual([['one', '10:00', '10:25'], ['two', '10:30', '10:40']]))
  test('before what was worked out already, that goes again', () => {
    const { pomodoro, street } = goOn(BEGUN, STREET, ms('11:10'))
    expect(cutAt('10:40', pomodoro, street)).toEqual([['one', '10:00', '10:25'], ['two', '10:30', '10:40']])
  })
  test('at home, all of it stays', () => {
    const { pomodoro, street } = goOn(BEGUN, STREET, ms('12:00'))
    expect(cut(pomodoro, street, at('12:30'))).toEqual([])
  })
})

describe('what became of it', () => {
  const rest = goOn(BEGUN, STREET, ms('10:26'))
  test('it goes on, in a break too', () => {
    expect(fateOf(BEGUN, view(STREET))).toBe('goes on')
    expect(fateOf(rest.pomodoro, view(rest.street))).toBe('goes on')
  })
  test('stopped elsewhere', () => {
    const op: Op = { do: 'edit-session', id: 'one', change: { ended_at: at('10:07') } }
    expect(fateOf(BEGUN, view(apply(STREET, op)))).toEqual({ over: at('10:07') })
  })
  test('another timer was started, in a round or in a break', () => {
    const other = begin('other', '10:28', 'read')
    expect(fateOf(BEGUN, view(apply(STREET, other)))).toEqual({ over: at('10:28') })
    expect(fateOf(rest.pomodoro, view(apply(rest.street, other)))).toEqual({ over: at('10:28') })
  })
  test('a session logged by an agent for some other time changes nothing', () => {
    const logged = { ...STREET.sessions[0], id: 'logged', ended_at: at('10:03') } as Street['sessions'][number]
    expect(fateOf(BEGUN, view({ ...STREET, sessions: [...STREET.sessions, logged] }))).toBe('goes on')
  })
  test.each<Op>([{ do: 'delete-session', id: 'one' }, { do: 'delete-task', id: 'read' }])(
    '$do: away while that can be undone, then lost', (op) => {
      expect(fateOf(BEGUN, view(STREET, BEGUN, [op]))).toBe('away')
      expect(fateOf(BEGUN, view(apply(STREET, op)))).toBe('lost')
    },
  )
})

test('what is worked on: the round, in a break the round before it, at home nothing', () => {
  expect(workOf(view(STREET))).toMatchObject({ task_id: 'read', session: { id: 'one' }, pomodoro: BEGUN })
  const { pomodoro: rest, street } = goOn(BEGUN, STREET, ms('10:26'))
  expect(workOf(view(street, rest))).toMatchObject({ session: { id: 'one' }, pomodoro: { resting: true } })
  const home = goOn(BEGUN, STREET, ms('12:00'))
  expect(workOf(view(home.street, home.pomodoro))).toBeNull()
  const other = apply(street, begin('other', '10:28'))
  expect(workOf(view(other, rest))).toMatchObject({ session: { id: 'other' }, pomodoro: null })
})

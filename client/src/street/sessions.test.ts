import { expect, test } from 'vitest'
import { apply, EMPTY, type Op, type Street } from './ops'
import { alsoThen, digits, runningSession, secondsOf, sessionsOf, spell, stamp, totalOf, writtenOn } from './sessions'
import { subtasksLine } from './subtasks'

const DAY = '2026-12-23'
const at = (time: string) => `${DAY}T${time}:00Z`
const task = (id: string) => ({ id, subject: id, due: DAY, repeat_days: '0123456', actor: 'human' })
const start = (id: string, time: string, task_id = 'read', subtask_id: string | null = null): Op => ({
  do: 'start-session',
  session: { id, task_id, subtask_id, day: DAY, started_at: at(time) },
})
const stop = (id: string, time: string, note = ''): Op => ({
  do: 'edit-session',
  id,
  change: { ended_at: at(time), note },
})
const after = (...ops: Op[]): Street => ops.reduce(apply, { ...EMPTY, tasks: [task('read'), task('math')] })
const times = (street: Street) => street.sessions.map(({ id, started_at, ended_at }) => [id, started_at, ended_at])

test('a second timer stops the first, and a start sent twice changes nothing', () => {
  const street = after(start('a', '11:10'), start('b', '11:30', 'math'), start('a', '11:10'))
  expect(times(street)).toEqual([
    ['a', at('11:10'), at('11:30')],
    ['b', at('11:30'), null],
  ])
  expect(runningSession(street)?.id).toBe('b')
})

test('a timer that turns out older than the running one ends where that began', () => {
  expect(times(after(start('b', '11:30'), start('a', '11:10')))).toEqual([
    ['b', at('11:30'), null],
    ['a', at('11:10'), at('11:30')],
  ])
})

test('work that was not timed leaves the timer running, and is added once', () => {
  const past: Op = {
    do: 'add-session',
    session: { id: 'p', task_id: 'math', subtask_id: null, day: DAY, started_at: at('09:00'), ended_at: at('10:00'), note: 'Sheet 3' },
  }
  const street = after(start('a', '11:10'), past, past)
  expect(times(street)).toEqual([
    ['a', at('11:10'), null],
    ['p', at('09:00'), at('10:00')],
  ])
  const then = (from: string, to: string, id?: string) => alsoThen(street, { started_at: at(from), ended_at: at(to) }, id)?.id
  expect([then('09:30', '09:40'), then('08:00', '09:01'), then('11:00', '12:00')]).toEqual(['p', 'p', 'a'])
  expect([then('08:00', '09:00'), then('10:00', '11:10'), then('09:30', '09:40', 'p')]).toEqual([undefined, undefined, undefined])
  const late = { ...street, sessions: street.sessions.map((one) => ({ ...one, ended_at: `${DAY}T10:00:40Z` })) }
  expect(alsoThen(late, { started_at: at('10:00'), ended_at: at('11:00') }, 'a')).toBeUndefined() // the same minute
})

test('a repeating task keeps its sessions; time adds up, with the running one counted', () => {
  const street = after(start('a', '09:00'), stop('a', '09:45'), start('b', '11:00'))
  const now = Date.parse(at('11:15'))
  expect(sessionsOf(street, 'read').map(({ id }) => id)).toEqual(['b', 'a'])
  expect(totalOf(street.sessions, now)).toBe(60 * 60)
  expect(sessionsOf(street, 'math')).toEqual([])
})

test('a clock set back never gives less than nothing', () => {
  expect(secondsOf({ started_at: at('11:00'), ended_at: null }, Date.parse(at('10:00')))).toBe(0)
})

test('notes and session notes are one list, newest first; empty ones are left out', () => {
  const street = after(
    start('a', '09:00'),
    stop('a', '09:45', 'Half of it'),
    { do: 'add-note', note: { id: 'n', task_id: 'read', subtask_id: null, text: 'Library copy', written_at: at('10:00') } },
    start('b', '11:00'),
  )
  expect(writtenOn(street, 'read').map(({ text }) => text)).toEqual(['Library copy', 'Half of it'])
})

test('deleting a task takes its sessions and notes along', () => {
  const street = after(start('a', '09:00'), start('b', '10:00', 'math'), { do: 'delete-task', id: 'read' })
  expect(street.sessions.map(({ id }) => id)).toEqual(['b'])
})

test.each([
  [7, '0:07', 'under a minute'],
  [42 * 60 + 17, '42:17', '42 min'],
  [97 * 60, '1:37:00', '1 h 37 min'],
  [7200, '2:00:00', '2 h'],
])('%i seconds: %s, %s', (seconds, shown, said) => {
  expect([digits(seconds), spell(seconds)]).toEqual([shown, said])
})

test('moments are written the way the server writes them', () => {
  expect(stamp(new Date('2026-12-23T16:40:07.512+05:30'))).toBe('2026-12-23T11:10:07Z')
})

test('a step has its own sessions and notes; deleted, it leaves them with the task', () => {
  const note = { id: 'n', task_id: 'read', subtask_id: null, text: 'Library copy', written_at: at('10:00') }
  const street = after(
    { do: 'add-subtask', subtask: { id: 'ch5', task_id: 'read', name: 'Chapter 5' } },
    { do: 'add-subtask', subtask: { id: 'ch6', task_id: 'read', name: 'Chapter 6' } },
    start('a', '09:00', 'read', 'ch5'),
    stop('a', '09:45', 'Half of it'),
    start('b', '11:00'),
    { do: 'add-note', note },
    { do: 'tick-subtask', id: 'ch6', day: DAY },
  )
  const texts = (from: Street, step?: string) => writtenOn(from, 'read', step).map(({ text }) => text)
  expect(sessionsOf(street, 'read', 'ch5').map(({ id }) => id)).toEqual(['a'])
  expect(texts(street, 'ch5')).toEqual(['Half of it'])
  const linked = apply(street, { do: 'edit-note', id: 'n', text: 'Library copy', subtask_id: 'ch5' })
  expect(texts(linked, 'ch5')).toEqual(['Library copy', 'Half of it'])
  expect(texts(apply(linked, { do: 'edit-note', id: 'n', text: 'Mine' }), 'ch5')).toEqual(['Mine', 'Half of it'])
  expect(subtasksLine(linked, 'read')).toBe('1 of 2 subtasks')
  const without = apply(linked, { do: 'delete-subtask', id: 'ch5' })
  expect(sessionsOf(without, 'read')).toHaveLength(2)
  expect(subtasksLine(without, 'read')).toBe('1 of 1 subtask')
})

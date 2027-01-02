import { expect, test } from 'vitest'
import { apply, EMPTY, type Op, type Street } from './ops'
import { alsoThen, digits, joined, runningSession, secondsOf, sessionsOf, spell, stamp, totalOf, wholeOf, writtenOn } from './sessions'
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

/** Three rounds, the last one running, and another session in between. */
const round = (id: string, time: string): Op => {
  const op = start(id, time)
  return op.do === 'start-session' ? { ...op, session: { ...op.session, first_id: 'one' } } : op
}
const inRounds = (...ops: Op[]) =>
  after(start('one', '10:00'), stop('one', '10:25', 'Chapter 5'), round('two', '10:30'), edit('two', { ended_at: at('10:55') }), round('three', '11:00'), ...ops)
const edit = (id: string, change: object): Op => ({ do: 'edit-session', id, change })

test('rounds are one session, and the breaks between them are no work', () => {
  const street = inRounds()
  const [session, ...others] = sessionsOf(street, 'read')
  expect(others).toEqual([])
  expect(session).toMatchObject({ id: 'one', started_at: at('10:00'), ended_at: null, note: 'Chapter 5' })
  expect(session?.rounds.map(({ id }) => id)).toEqual(['one', 'two', 'three'])
  const now = Date.parse(at('11:10'))
  expect(session && secondsOf(session, now)).toBe(60 * 60)
  const over = sessionsOf(apply(street, edit('three', { ended_at: at('11:25') })), 'read')
  expect(over).toMatchObject([{ ended_at: at('11:25') }])
  expect(totalOf(over, now)).toBe(75 * 60)
  for (const row of street.sessions) expect(wholeOf(street, row)?.id).toBe('one')
})

test('the note and the step are one for all rounds, the times are not', () => {
  const study = { id: 'n', task_id: 'read', subtask_id: null, session_id: 'one', text: '2.1 Entropy', written_at: at('11:20') }
  const street = inRounds(edit('three', { ended_at: at('11:20'), note: 'Chapter 6', subtask_id: 'ch6' }), { do: 'add-note', note: study })
  expect(street.sessions.map(({ note, subtask_id }) => [note, subtask_id])).toEqual([['Chapter 6', 'ch6'], ['', 'ch6'], ['', 'ch6']])
  expect(times(street).at(-1)).toEqual(['three', at('11:00'), at('11:20')])
  expect(writtenOn(street, 'read')).toMatchObject([
    { text: '2.1 Entropy', note: { id: 'n' }, session: { id: 'one', number: 1 } },
    { text: 'Chapter 6', session: { id: 'one', number: 1 } },
  ])
  expect(apply(street, edit('two', { subtask_id: null })).notes).toMatchObject([{ subtask_id: null }])
  expect(apply(street, edit('gone', { note: 'x' }))).toBe(street)
})

test('deleted it goes with all its rounds, and a round on its own', () => {
  expect(inRounds({ do: 'delete-session', id: 'one' }).sessions).toEqual([])
  expect(inRounds({ do: 'delete-session', id: 'two' }).sessions.map(({ id }) => id)).toEqual(['one', 'three'])
})

test('a round whose first one is gone still shows, and can be written on', () => {
  const left = { ...inRounds(), sessions: inRounds().sessions.slice(1) }
  const street = apply(left, edit('three', { note: 'Kept' }))
  expect(sessionsOf(street, 'read')).toMatchObject([{ note: 'Kept', rounds: [{ id: 'two' }, { id: 'three' }] }])
})

test('work in a break is no work twice, and its own rounds are not in the way', () => {
  const street = inRounds(stop('three', '11:25'))
  const then = (from: string, to: string, id?: string) => alsoThen(street, { started_at: at(from), ended_at: at(to) }, id)?.id
  expect([then('10:25', '10:30'), then('10:25', '10:40'), then('10:25', '10:40', 'one')]).toEqual([undefined, 'two', undefined])
})

test('sessions from a copy kept before there were rounds stay as they are', () => {
  const rows = [{ id: 'a', started_at: at('09:00'), ended_at: at('10:00') }, { id: 'b', started_at: at('11:00'), ended_at: null }]
  expect(joined(rows).map(({ id, rounds }) => [id, rounds.length])).toEqual([['a', 1], ['b', 1]])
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
  // The same number on the page of the step as on that of the task.
  const later = apply(street, { do: 'edit-session', id: 'b', change: { subtask_id: 'ch6' } })
  expect(sessionsOf(later, 'read').map(({ id, number }) => [id, number])).toEqual([['b', 2], ['a', 1]])
  expect(sessionsOf(later, 'read', 'ch6')).toMatchObject([{ id: 'b', number: 2 }])
  const linked = apply(street, { do: 'edit-note', id: 'n', text: 'Library copy', subtask_id: 'ch5' })
  expect(texts(linked, 'ch5')).toEqual(['Library copy', 'Half of it'])
  expect(texts(apply(linked, { do: 'edit-note', id: 'n', text: 'Mine' }), 'ch5')).toEqual(['Mine', 'Half of it'])
  expect(subtasksLine(linked, 'read')).toBe('1 of 2 subtasks')
  const without = apply(linked, { do: 'delete-subtask', id: 'ch5' })
  expect(sessionsOf(without, 'read')).toHaveLength(2)
  expect(subtasksLine(without, 'read')).toBe('1 of 1 subtask')
})

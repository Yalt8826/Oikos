import type { Day } from './days'
import type { Note, Session, Street } from './ops'

/** A moment the way the server writes it, so both copies of a session are the same. */
export const stamp = (at: Date) => `${at.toISOString().slice(0, 19)}Z`

export const runningSession = (street: Street): Session | undefined =>
  street.sessions.find(({ ended_at }) => ended_at === null)

type Times = Pick<Session, 'started_at' | 'ended_at'>
/** Put together by joined(), or only one stretch. */
type Timed = Times & { rounds?: readonly Times[] }

/** A session as it is shown. Its times are where the first round began and the last one ended, and a break is no work. */
export type Whole<T = Session> = T & { rounds: readonly T[] }

/** Puts the rounds of each session together. One without any is its own only round. */
export function joined<T extends Pick<Session, 'id' | 'first_id'> & Times>(rows: readonly T[]): Whole<T>[] {
  const sessions = new Map<string, T[]>()
  for (const row of rows) {
    const id = row.first_id ?? row.id
    sessions.set(id, [...(sessions.get(id) ?? []), row])
  }
  return [...sessions].flatMap(([id, found]) => {
    const rounds = found.sort((a, b) => a.started_at.localeCompare(b.started_at))
    const [began] = rounds
    const first = rounds.find((round) => round.id === id) ?? began // the note is on that one
    if (!first || !began) return []
    const ends = rounds.map(({ ended_at }) => ended_at)
    const ended_at = ends.reduce((last, end) => (last === null || end === null ? null : end > last ? end : last))
    return [{ ...first, started_at: began.started_at, ended_at, rounds }]
  })
}

/** The session that this round is one of. */
export const wholeOf = ({ sessions }: Street, { id, first_id }: Session): Whole | undefined =>
  joined(sessions.filter((row) => (row.first_id ?? row.id) === (first_id ?? id)))[0]

/** Never below zero, even if the phone's clock was set back meanwhile. */
export function secondsOf({ started_at, ended_at, rounds }: Timed, now: number): number {
  if (rounds) return totalOf(rounds, now)
  const end = ended_at === null ? now : Date.parse(ended_at)
  return Math.max(0, Math.floor((end - Date.parse(started_at)) / 1000))
}

export const totalOf = (sessions: readonly Timed[], now: number): number =>
  sessions.reduce((sum, session) => sum + secondsOf(session, now), 0)

/** '4 rounds', nothing for a session without any. */
export const roundsLine = ({ rounds }: { rounds: readonly unknown[] }) => (rounds.length > 1 ? `${rounds.length} rounds` : '')

/** One that was started before the kind was kept, or by an app that was not updated yet, is known by its rounds. */
export const isPomodoro = ({ kind, rounds }: Whole): boolean => kind === 'pomodoro' || rounds.length > 1

/** Which one of its task it is, the oldest being 1. On the page of a step it has the same number. */
export type Numbered = Whole & { number: number }

/** The sessions of a task, or only those for one of its subtasks, newest first. */
export const sessionsOf = (street: Street, taskId: string, subtaskId?: string): Numbered[] =>
  joined(street.sessions.filter((session) => isOf(session, taskId)))
    .sort((a, b) => a.started_at.localeCompare(b.started_at))
    .map((session, before) => ({ ...session, number: before + 1 }))
    .filter((session) => isOf(session, taskId, subtaskId))
    .reverse()

const isOf = (row: Session | Note, taskId: string, subtaskId?: string) =>
  row.task_id === taskId && (subtaskId === undefined || row.subtask_id === subtaskId)

/**
 * Other work in the same time, or a part of it. Seconds do not matter: one can begin in the minute the other ends. With the
 * id of a session its own rounds are left out.
 */
export function alsoThen(street: Street, times: Times, id?: string): Session | undefined {
  const inMinutes = ({ started_at, ended_at }: Times) => [started_at.slice(0, 16), ended_at?.slice(0, 16) ?? '9'] as const
  const [from, to] = inMinutes(times)
  return street.sessions.find((other) => {
    const [began, ended] = inMinutes(other)
    return (other.first_id ?? other.id) !== id && began < to && ended > from
  })
}

export const onDay = (sessions: readonly Session[], day: Day) => sessions.filter((session) => session.day === day)

/** The session it was written in or belongs to, if any. Without a note it is what was typed in the session itself. */
export type Written = { at: string; text: string; note?: Note; session?: Numbered | undefined }

/** Everything written on a task or one of its subtasks, in a session or outside one, newest first. */
export function writtenOn(street: Street, taskId: string, subtaskId?: string): Written[] {
  const sessions = sessionsOf(street, taskId)
  const notes = street.notes
    .filter((note) => isOf(note, taskId, subtaskId))
    .map((note): Written => ({ at: note.written_at, text: note.text, note, session: sessions.find(({ id }) => id === note.session_id) }))
  const inSessions = sessions
    .filter((session) => isOf(session, taskId, subtaskId))
    .filter(({ note }) => note !== '')
    .map((session): Written => ({ at: session.ended_at ?? session.started_at, text: session.note, session }))
  return [...notes, ...inSessions].sort((a, b) => b.at.localeCompare(a.at))
}

/** '0:07', '42:17', '1:42:17' */
export function digits(seconds: number): string {
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  const two = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`
}

/** 'under a minute', '55 min', '2 h', '1 h 37 min' */
export function spell(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  if (minutes === 0) return 'under a minute'
  const h = Math.floor(minutes / 60)
  return [h > 0 && `${h} h`, minutes % 60 > 0 && `${minutes % 60} min`].filter(Boolean).join(' ')
}

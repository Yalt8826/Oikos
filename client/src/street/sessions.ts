import type { Day } from './days'
import type { Note, Session, Street } from './ops'

/** A moment the way the server writes it, so both copies of a session are the same. */
export const stamp = (at: Date) => `${at.toISOString().slice(0, 19)}Z`

export const runningSession = (street: Street): Session | undefined =>
  street.sessions.find(({ ended_at }) => ended_at === null)

/** Never below zero, even if the phone's clock was set back meanwhile. */
export function secondsOf({ started_at, ended_at }: Pick<Session, 'started_at' | 'ended_at'>, now: number): number {
  const end = ended_at === null ? now : Date.parse(ended_at)
  return Math.max(0, Math.floor((end - Date.parse(started_at)) / 1000))
}

export const totalOf = (sessions: readonly Session[], now: number) =>
  sessions.reduce((sum, session) => sum + secondsOf(session, now), 0)

/** The sessions of a task, newest first. */
export const sessionsOf = (street: Street, taskId: string): Session[] =>
  street.sessions
    .filter(({ task_id }) => task_id === taskId)
    .sort((a, b) => b.started_at.localeCompare(a.started_at))

export const onDay = (sessions: readonly Session[], day: Day) => sessions.filter((session) => session.day === day)

export type Written = { at: string; text: string } & ({ note: Note } | { session: Session })

/** Everything written on a task, in a session or outside one, newest first. */
export function writtenOn(street: Street, taskId: string): Written[] {
  const notes = street.notes
    .filter(({ task_id }) => task_id === taskId)
    .map((note): Written => ({ at: note.written_at, text: note.text, note }))
  const inSessions = sessionsOf(street, taskId)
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

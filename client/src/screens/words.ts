import { turns } from '../street/birthdays'
import { dayFrom, repeats, type TodayTask } from '../street/views'
import { dateName, dayOf, weekdayName, type Day, type DayEnd } from '../street/days'
import { ACTIVITY_KINDS, timeIn } from '../street/activities'
import type { Activity, CalendarEvent, Change, Habit, Page, Session, Task } from '../street/ops'
import { endOf, isHome, type Pomodoro, type Work } from '../street/pomodoro'
import { spell, totalOf } from '../street/sessions'

/** '17:00 to 18:30'. One that was carried over to another day has lost its hour. */
const hoursLine = ({ repeat_days, due, starts_at, ends_at }: Task, day: Day) =>
  starts_at && ends_at && (repeat_days !== null || due === day) ? `${starts_at} to ${ends_at}` : ''

/** '21:30 to 22:15. Every day. Counts for Reading', on its own day or on another. */
export function taskLine(task: Task, habits: readonly Habit[], day = task.due): string {
  if (task.repeat_days === null) return hoursLine(task, day)
  const linked = habits.filter(({ task_id }) => task_id === task.id).map(({ name }) => name)
  return joinLines(hoursLine(task, day), repeats(task.repeat_days), linked.length ? `Counts for ${linked.join(' and ')}` : '')
}

export function todayLine({ task, carriedFrom }: TodayTask, habits: readonly Habit[], today: Day): string {
  return carriedFrom ? `From ${dayFrom(carriedFrom, today)}` : taskLine(task, habits, today)
}

/** When a one-time task is due: 'From yesterday', 'Today. 17:00 to 18:30', 'Friday', '1 January' */
export const dueLine = (task: Task, today: Day) =>
  task.due < today ? `From ${dayFrom(task.due, today)}` : joinLines(dayTitle(task.due, today), hoursLine(task, task.due))

/** For a task that is neither today nor tomorrow: 'Friday', '1 January', 'Every Sunday' */
export function laterLine(task: Task, day: Day, habits: readonly Habit[], today: Day): string {
  if (task.repeat_days === null) return joinLines(capital(dayFrom(day, today)), hoursLine(task, day))
  // Repeating tasks that have begun come up within a week, which their weekdays already say.
  return joinLines(task.due > today ? `From ${dayFrom(day, today)}` : '', taskLine(task, habits))
}

/** 'College. Hall 2. Mon, Wed, Fri', 'Reminder. Every month', and on one of its days: 'Birthday. Turns 28' */
export function eventLine(event: CalendarEvent, on: Day): string {
  const { kind, label, place, repeat_days, day, last_day } = event
  if (kind === 'birthday') return joinLines('Birthday', capital(turns(event, on)), place)
  return joinLines(
    kind === 'reminder' ? 'Reminder' : '',
    label,
    place,
    repeat_days !== null ? repeats(repeat_days) : last_day > day ? `${dateName(day)} to ${dateName(last_day)}` : '',
  )
}

/** 'Monday, 4 January, 10:00 to 11:00', for a reminder 'Monday, 4 January, 17:00' */
export function eventWhen({ kind, starts_at, ends_at }: CalendarEvent, on: Day): string {
  const hours = starts_at === null ? '' : kind === 'reminder' ? `, ${starts_at}` : `, ${starts_at} to ${ends_at}`
  return `${weekdayName(on)}, ${dateName(on)}${hours}`
}

/** 'Watched. 2 h 30 min. PVR' */
export const activityLine = (activity: Activity) =>
  joinLines(
    activity.kind === 'other' ? '' : (ACTIVITY_KINDS.find(({ kind }) => kind === activity.kind)?.word ?? ''),
    timeIn([activity]),
    activity.place,
  )

export const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)

/** 'Noesis' for what an agent did, nothing for what you did. */
export const agentName = (actor: string) => (actor.startsWith('agent:') ? capital(actor.slice(6)) : '')

/** 'Noesis changed 1 thing', 'Noesis and Hygeia changed 5 things' */
export function newsLine(changes: readonly Change[]): string {
  if (changes.length === 0) return 'What your agents changed'
  const names = [...new Set(changes.map(({ actor }) => agentName(actor)))]
  const who = names.length > 2 ? `${names.length} agents` : names.join(' and ')
  return `${who} changed ${changes.length} ${changes.length === 1 ? 'thing' : 'things'}`
}

/** '4 notes, the last today' */
export function pagesLine(notebook: readonly Page[], today: Day, ends: readonly DayEnd[]): string {
  const last = notebook.at(-1)
  if (!last) return 'Nothing written yet'
  const day = dayOf(new Date(last.written_at), ends)
  const when = day === today ? 'today' : dayFrom(day, today)
  return notebook.length === 1 ? `1 note, from ${when}` : `${notebook.length} notes, the last from ${when}`
}

/** '42 sessions, 28 h 39 min', kept on one line. The one that runs is not counted yet. */
export function workedLine(sessions: readonly Session[]): string {
  const past = sessions.filter(({ ended_at }) => ended_at !== null)
  if (past.length === 0) return ''
  const words = `${past.length} ${past.length === 1 ? 'session' : 'sessions'}, ${spell(totalOf(past, 0))}`
  return words.replaceAll(' ', '\u00a0')
}

/** 'Round 2 of 4', 'Break, then round 3 of 4' */
export function roundLine(leg: Pomodoro): string {
  const { round, rounds, resting } = leg
  if (isHome(leg)) return 'Home'
  return resting ? `Break, then round ${round + 1} of ${rounds}` : `Round ${round} of ${rounds}`
}

/** Seconds until the round or the break is over. */
export const leftOf = (leg: Pomodoro, now: number) => Math.max(0, Math.ceil(((endOf(leg) ?? now) - now) / 1000))

export const roundNote = (round: number) => `Note for round ${round}`

/** 'Note for this session', 'Note for round 2' */
export const noteOf = ({ pomodoro }: Work) => (pomodoro ? roundNote(pomodoro.round) : 'Note for this session')

/** 'Done today', 'Done yesterday', 'Done 12 December' */
export const doneOn = (day: Day, today: Day) => `Done ${day === today ? 'today' : dayFrom(day, today)}`

export const joinLines = (...parts: string[]) => parts.filter(Boolean).join('. ')

/** '18:10' */
export const timeOf = (at: Date | string) => clock.format(new Date(at))

/** When a session was started: 'Today, 16:40' */
export const startOf = ({ day, started_at }: Pick<Session, 'day' | 'started_at'>, today: Day) =>
  `${dayTitle(day, today)}, ${timeOf(started_at)}`

/** 'Today', 'Yesterday', 'Monday', '12 December' */
export const dayTitle = (day: Day, today: Day) => (day === today ? 'Today' : capital(dayFrom(day, today)))

const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

/** 'No connection since 18:10, 2 things waiting' */
export function lostLine(since: Date, waiting: number): string {
  const things = waiting === 0 ? '' : `, ${waiting} ${waiting === 1 ? 'thing' : 'things'} waiting`
  return `No connection since ${timeOf(since)}${things}`
}

export const doneLine = (tasks: readonly TodayTask[]) =>
  tasks.length ? `${tasks.filter(({ done }) => done).length} of ${tasks.length} done` : ''

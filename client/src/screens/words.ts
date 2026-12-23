import { dayFrom, repeats, type TodayTask } from '../street/views'
import type { Day } from '../street/days'
import type { Habit, Session, Task } from '../street/ops'

/** 'Every day. Counts for Reading' */
export function taskLine(task: Task, habits: readonly Habit[]): string {
  if (task.repeat_days === null) return ''
  const linked = habits.filter(({ task_id }) => task_id === task.id).map(({ name }) => name)
  return repeats(task.repeat_days) + (linked.length ? `. Counts for ${linked.join(' and ')}` : '')
}

export function todayLine({ task, carriedFrom }: TodayTask, habits: readonly Habit[], today: Day): string {
  return carriedFrom ? `From ${dayFrom(carriedFrom, today)}` : taskLine(task, habits)
}

/** When a one-time task is due: 'From yesterday', 'Today', 'Friday', '1 January' */
export const dueLine = ({ due }: Task, today: Day) =>
  due < today ? `From ${dayFrom(due, today)}` : dayTitle(due, today)

/** For a task that is neither today nor tomorrow: 'Friday', '1 January', 'Every Sunday' */
export function laterLine(task: Task, day: Day, habits: readonly Habit[], today: Day): string {
  if (task.repeat_days === null) return capital(dayFrom(day, today))
  // Repeating tasks that have begun come up within a week, which their weekdays already say.
  return joinLines(task.due > today ? `From ${dayFrom(day, today)}` : '', taskLine(task, habits))
}

export const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)

export const joinLines = (...parts: string[]) => parts.filter(Boolean).join('. ')

/** '18:10' */
export const timeOf = (at: Date | string) => clock.format(new Date(at))

/** '16:40 to 17:25' */
export const timesOf = ({ started_at, ended_at }: Pick<Session, 'started_at' | 'ended_at'>) =>
  `${timeOf(started_at)} to ${ended_at === null ? 'now' : timeOf(ended_at)}`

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

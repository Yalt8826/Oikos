import { addDays, daysFrom, minutesOn, weekdayOf, type Day } from './days'
import type { Activity, CalendarEvent, PlannedMeal, Session, Street, Task } from './ops'
import { lastOn, nextOn, takesPlace } from './series'
import { joined, secondsOf, spell, totalOf, type Whole } from './sessions'
import { fallsOn, habitsFor, tasksToday, type TodayTask } from './views'

type Done = { day: Day; task_id: string; subject: string }
/** With the name of its task, which may be gone from the app's own lists. */
export type Worked = Pick<Session, 'id' | 'first_id' | 'day' | 'task_id' | 'started_at' | 'ended_at'> & {
  subject: string
  /** The name of the one it was for, if any. */
  subtask?: string | null | undefined
}
export type PastDay = { done: readonly Done[]; sessions: readonly Worked[] }
export type Past = ReadonlyMap<Day, PastDay>

/** From this day on the app has every tick and session itself. RECENT in street.py */
export const recentFrom = (today: Day) => addDays(today, -14)

/** The whole weeks a month is part of. */
export function monthGrid(day: Day): Day[] {
  const first = `${day.slice(0, 7)}-01`
  const before = weekdayOf(first)
  const weeks = [4, 5, 6].find((n) => !addDays(first, n * 7 - before).startsWith(day.slice(0, 7))) ?? 6
  return daysFrom(addDays(first, -before), weeks * 7)
}

/** Whole days first, then by the clock. */
export const eventsOn = (street: Pick<Street, 'events'>, day: Day): CalendarEvent[] =>
  street.events
    .filter((event) => takesPlace(event, day))
    .sort((a, b) => (a.starts_at ?? '').localeCompare(b.starts_at ?? ''))

/** Minutes since midnight. One that ends the next morning goes on beyond 24 hours, and so does a reminder. */
export function hoursOf({ starts_at, ends_at }: Pick<CalendarEvent, 'starts_at' | 'ends_at'>) {
  if (starts_at === null || ends_at === null) return null
  const [from, to] = [minutes(starts_at), minutes(ends_at)]
  return { from, to: to > from ? to : to + DAY }
}
const DAY = 24 * 60
const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))

/** '09:05', also for minutes beyond midnight. */
export function clockAt(minute: number): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(Math.floor(minute / 60) % 24)}:${two(minute % 60)}`
}

/** '10:30' and 45 minutes: '11:15' */
export const clockAfter = (clock: string, minute: number) => clockAt(minutes(clock) + minute)

/** Until 04:00 the day before goes on for a task, so one at 00:30 is late that night. */
export const NIGHT = 4 * 60
/** The minute of the app's day, whose last four hours come after midnight. */
export const inTheDay = (clock: string) => minutes(clock) + (isNight(clock) ? DAY : 0)
export const isNight = (clock: string) => minutes(clock) < NIGHT

/** When a task is planned on a day. One that was carried over is not: that hour is gone. */
export function planOf(task: Task, day: Day): Span | null {
  const isItsDay = task.repeat_days === null ? task.due === day : fallsOn(task, day)
  const hours = isItsDay ? hoursOf({ starts_at: task.starts_at ?? null, ends_at: task.ends_at ?? null }) : null
  return hours && hours.from < NIGHT ? { from: hours.from + DAY, to: hours.to + DAY } : hours
}

/** A task on a day of the calendar. */
export type DayTask = {
  id: string
  subject: string
  done: boolean
  /** Missing for one that was finished long ago. */
  task?: Task | undefined
  /** On today: with what it says there. */
  today?: TodayTask
}

/**
 * Today is what Today lists. A day before it has what was done then, and a coming one what falls on it: nobody
 * knows yet what will be carried over.
 */
export function tasksOn(street: Street, past: Past, day: Day, today: Day): DayTask[] {
  const listed = ({ id, subject }: Task) => ({ id, subject })
  if (day === today) return tasksToday(street, today).map((item) => ({ ...listed(item.task), done: item.done, task: item.task, today: item }))
  if (day > today) {
    const finished = new Set(street.done.map(({ task_id }) => task_id))
    return street.tasks
      .filter((task) => (task.repeat_days === null ? task.due === day && !finished.has(task.id) : fallsOn(task, day)))
      .map((task) => ({ ...listed(task), done: false, task }))
  }
  if (day >= recentFrom(today)) {
    const then = new Set(street.done.filter((done) => done.day === day).map(({ task_id }) => task_id))
    return street.tasks.filter(({ id }) => then.has(id)).map((task) => ({ ...listed(task), done: true, task }))
  }
  return (past.get(day)?.done ?? []).map(({ task_id: id, subject }) => ({
    ...{ id, subject, done: true },
    task: street.tasks.find((task) => task.id === id),
  }))
}

export function sessionsOn(street: Street, past: Past, day: Day, today: Day): readonly Whole<Worked>[] {
  const then = day < recentFrom(today) && past.get(day)
  if (then) return joined(then.sessions)
  const rows = street.sessions
    .filter((session) => session.day === day)
    .map((session) => ({
      ...session,
      subject: street.tasks.find(({ id }) => id === session.task_id)?.subject ?? '',
      subtask: street.subtasks.find(({ id }) => id === session.subtask_id)?.name,
    }))
  return joined(rows)
}

/** 'Under a minute' is not worth a word: '1 h 25 min', on one task or on all of them. */
export function workedOn(sessions: readonly Whole<Worked>[], taskId?: string): string {
  const of = sessions.filter(({ task_id }) => taskId === undefined || task_id === taskId)
  const seconds = totalOf(of.flatMap(({ rounds }) => rounds.filter(({ ended_at }) => ended_at)), 0)
  return seconds >= 60 ? spell(seconds) : ''
}

/** The same for one task, with the subtasks it went into: '1 h on Trees, Graphs', or '1 h, 25 min of it on Trees' */
export function workedOnParts(sessions: readonly Whole<Worked>[], taskId: string): string {
  const time = workedOn(sessions, taskId)
  const parts = sessions.filter(({ task_id, subtask, rounds }) => task_id === taskId && subtask && rounds.some(({ ended_at }) => ended_at))
  const onParts = workedOn(parts)
  const names = [...new Set(parts.map(({ subtask }) => subtask))].join(', ')
  if (!onParts) return time
  return onParts === time ? `${time} on ${names}` : `${time}, ${onParts} of it on ${names}`
}

/** The tasks that were worked on without being among those of the day: not finished then, or not meant for it. */
export function alsoWorkedOn(street: Street, tasks: readonly DayTask[], sessions: readonly Whole<Worked>[]): DayTask[] {
  const others = sessions.filter(({ task_id, subject }) => subject && !tasks.some(({ id }) => id === task_id))
  return [...new Map(others.map(({ task_id, subject }) => [task_id, subject]))].map(([id, subject]) => ({
    ...{ id, subject, done: false },
    task: street.tasks.find((task) => task.id === id),
  }))
}

/** On today the habits of the day, on a day before it those that were ticked, and on a coming one those with set days. */
export const habitsOn = (street: Street, day: Day, today: Day) =>
  habitsFor(street.habits, day)
    .map((habit) => ({ habit, done: habit.days.includes(day) }))
    .filter(({ habit, done }) => done || day === today || (day > today && habit.repeat_days))

type Span = { from: number; to: number }
/** So short that its name would not fit any more. */
const SHORTEST = 24

type Lane = { lane: number; lanes: number }
/** Puts what overlaps side by side: in which lane each goes, and of how many. */
export function sideBySide<T extends Span>(spans: readonly T[]): (T & Lane)[] {
  const placed: (T & Lane)[] = []
  let group: typeof placed = []
  let over = 0
  const end = ({ from, to }: Span) => Math.max(to, from + SHORTEST)
  for (const span of [...spans].sort((a, b) => a.from - b.from || b.to - a.to)) {
    if (span.from >= over) group = []
    let lane = 0
    while (group.some((other) => other.lane === lane && end(other) > span.from)) lane++
    const block = { ...span, lane, lanes: 1 }
    group.push(block)
    placed.push(block)
    const lanes = Math.max(...group.map((other) => other.lane)) + 1
    for (const other of group) other.lanes = lanes
    over = Math.max(group.length === 1 ? 0 : over, end(span))
  }
  return placed
}

export type Block = Span & {
  key: string
  title: string
  /** The subtask that was worked on. */
  part?: string | undefined
  /** 'Hall 2', '1 h 25 min' */
  about: string
  /** Work on a planned task lies inside its plan, which then needs no name. */
  isInside?: boolean
  isCovered?: boolean
} & ({ event: CalendarEvent } | { activity: Activity } | { task: Task; done: boolean } | { session: Whole<Worked> })

type OnDay = {
  events: readonly CalendarEvent[]
  activities: readonly Activity[]
  tasks: readonly DayTask[]
  sessions: readonly Whole<Worked>[]
}

/** Everything with an hour on a day: what was planned, and what was done. */
export function blocksOn({ events, activities, tasks, sessions }: OnDay, day: Day, now: Date): (Block & Lane)[] {
  const planned = events.flatMap((event): Block[] => {
    const hours = hoursOf(event)
    if (!hours) return []
    // A reminder is a moment: as long as its name needs.
    const to = event.kind === 'reminder' ? hours.from + SHORTEST : hours.to
    return [{ from: hours.from, to, key: event.id, title: event.title, about: event.place, event }]
  })
  const done = activities.flatMap((activity): Block[] => {
    const hours = hoursOf(activity)
    if (!hours) return []
    const about = [spell((hours.to - hours.from) * 60), activity.place].filter(Boolean).join('. ')
    return [{ ...hours, key: activity.id, title: activity.title, about, activity }]
  })
  const worked = sessions.map((session): Block => {
    const from = minutesOn(day, new Date(session.started_at))
    const to = Math.max(from, minutesOn(day, session.ended_at ? new Date(session.ended_at) : now))
    // With breaks in it, it is longer than the work.
    const about = spell(session.rounds.length > 1 ? secondsOf(session, now.getTime()) : (to - from) * 60)
    return { from, to, key: session.id, title: session.subject, part: session.subtask ?? undefined, about, session }
  })
  const isInside = (session: Block, plan: Block) =>
    'session' in session && 'task' in plan && session.session.task_id === plan.task.id && session.from < plan.to && session.to > plan.from
  const plans = tasks.flatMap(({ task, done }): Block[] => {
    const plan = task && planOf(task, day)
    return plan ? [{ ...plan, key: task.id, title: task.subject, about: done ? 'Done' : '', task, done }] : []
  })
  const alone = worked.filter((session) => !plans.some((plan) => isInside(session, plan)))
  // A plan and the work inside it are placed as one, as long as both together.
  const placed = [...planned, ...done, ...plans, ...alone].map((block) => {
    const inside = worked.filter((session) => isInside(session, block))
    const all = [block, ...inside]
    return { block, inside, from: Math.min(...all.map(({ from }) => from)), to: Math.max(...all.map(({ to }) => to)) }
  })
  return sideBySide(placed).flatMap(({ block, inside, lane, lanes }) => [
    { ...block, lane, lanes, isCovered: inside.length > 0 },
    ...inside.map((session) => ({ ...session, lane, lanes, isInside: true })),
  ])
}

/** The hours to draw: the usual ones, and more only for what lies outside them. */
export function hoursShown(spans: readonly Span[]): { first: number; last: number } {
  const first = Math.floor(Math.min(8 * 60, ...spans.map(({ from }) => from)) / 60)
  const last = Math.ceil(Math.max(22 * 60, ...spans.map(({ to }) => to)) / 60)
  return { first: Math.max(0, first), last: Math.min(30, last) }
}

/** An event, a one-time task or an activity, with the day it is found under. */
export type Listed = { key: string; day: Day } & (
  | { event: CalendarEvent }
  | { activity: Activity }
  | { task: Task; done: boolean }
  | { plan: PlannedMeal }
)

/** What comes up from today on, day by day. Repeating tasks would only repeat themselves. */
export function comingUp(street: Street, today: Day, days: number): { day: Day; rows: Listed[] }[] {
  return daysFrom(today, days)
    .map((day) => {
      const events = eventsOn(street, day).map((event): Listed => ({ key: event.id, day, event }))
      const tasks = tasksOn(street, new Map(), day, today).flatMap(({ task, done }): Listed[] =>
        task?.repeat_days === null ? [{ key: task.id, day, task, done }] : [],
      )
      const plans = plannedOn(street, day, today).map((plan): Listed => ({ key: plan.id, day, plan }))
      return { day, rows: [...events, ...tasks, ...plans] }
    })
    .filter(({ rows }) => rows.length > 0)
}

/**
 * Every event, task, activity and planned meal with these words in it, each one once: the next first, then the last
 * of those over. 'Birthday' finds all birthdays.
 */
export function findIn(street: Street, words: string, today: Day): { coming: Listed[]; earlier: Listed[] } {
  const wanted = words.trim().toLowerCase()
  const has = (...texts: string[]) => texts.some((text) => text.toLowerCase().includes(wanted))
  const events = street.events
    .filter(({ title, place, label, notes = '', kind }) => has(title, place, label, notes, kind === 'event' ? '' : (kind ?? '')))
    .map((event): Listed => ({ key: event.id, day: nextOn(event, today) ?? lastOn(event), event }))
  const tasks = street.tasks
    .filter(({ subject }) => has(subject))
    .map((task): Listed => {
      const done = task.repeat_days === null ? street.done.find(({ task_id }) => task_id === task.id)?.day : undefined
      const due = task.due > today ? task.due : today // still open, so it is one of today's
      return { key: task.id, day: done ?? due, task, done: done !== undefined }
    })
  const activities = street.activities
    .filter(({ title, place }) => has(title, place))
    .map((activity): Listed => ({ key: activity.id, day: activity.day, activity }))
  const plans = street.planned_meals
    .filter(({ day, text }) => day >= today && has(text))
    .map((plan): Listed => ({ key: plan.id, day: plan.day, plan }))
  const all = [...events, ...tasks, ...activities, ...plans].sort((a, b) => a.day.localeCompare(b.day))
  return { coming: all.filter(({ day }) => day >= today), earlier: all.filter(({ day }) => day < today).reverse() }
}

/** What is to be eaten on a day, by the clock, and then what has no hour. On a day that is over nothing is planned any more. */
export const plannedOn = (street: Street, day: Day, today: Day): PlannedMeal[] =>
  day < today ? [] : street.planned_meals.filter((plan) => plan.day === day).sort((a, b) => place(a) - place(b))
/** All of them from today on. */
export const plannedFrom = (street: Street, today: Day): PlannedMeal[] =>
  [...new Set(street.planned_meals.map(({ day }) => day))].sort().flatMap((day) => plannedOn(street, day, today))
const place = ({ at }: PlannedMeal) => (at === null ? 2 * DAY : inTheDay(at))

/** The labels in use, the most used first. */
export function labelsIn(events: readonly CalendarEvent[]): string[] {
  const uses = new Map<string, number>()
  for (const { label } of events) if (label) uses.set(label, (uses.get(label) ?? 0) + 1)
  return [...uses].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([label]) => label)
}

/** '2 events today', 'Nothing today' */
export function eventsLine(street: Street, today: Day): string {
  const count = eventsOn(street, today).length
  return count === 0 ? 'Nothing today' : `${count} ${count === 1 ? 'event' : 'events'} today`
}

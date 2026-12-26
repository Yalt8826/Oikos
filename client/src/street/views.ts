import type { Weeks } from '../parts/grid'
import { addDays, dateName, daysFrom, mondayOf, monthName, weekdayName, weekdayOf, type Day } from './days'
import type { Habit, Street, Task } from './ops'

/** Whether a repeating task falls on a day. */
export function fallsOn(task: Task, day: Day): boolean {
  return task.repeat_days !== null && day >= task.due && task.repeat_days.includes(String(weekdayOf(day)))
}

export type TodayTask = { task: Task; done: boolean; carriedFrom: Day | null }

/** Today's tasks as they are listed: in the order they were made, those carried over last. */
export function tasksToday(street: Street, today: Day): TodayTask[] {
  const doneDays = daysByTask(street)
  const listed = street.tasks.flatMap((task): TodayTask[] => {
    const days = doneDays.get(task.id)
    if (task.repeat_days !== null) {
      if (!fallsOn(task, today) && !days?.has(today)) return []
      return [{ task, done: days?.has(today) ?? false, carriedFrom: null }]
    }
    const done = days?.has(today) ?? false
    const open = !days?.size
    if (!done && !(open && task.due <= today)) return []
    return [{ task, done, carriedFrom: task.due < today ? task.due : null }]
  })
  return [...listed.filter((t) => !t.carriedFrom), ...listed.filter((t) => t.carriedFrom)]
}

export function tasksTomorrow(street: Street, today: Day): Task[] {
  const tomorrow = addDays(today, 1)
  return street.tasks.filter((task) =>
    task.repeat_days === null ? task.due === tomorrow && !isDone(street, task) : fallsOn(task, tomorrow),
  )
}

/** Tasks on neither list, with the day they come up next. */
export function tasksLater(street: Street, today: Day): { task: Task; day: Day }[] {
  const tomorrow = addDays(today, 1)
  const listed = new Set(tasksToday(street, today).map(({ task }) => task.id))
  return street.tasks
    .filter((task) => !listed.has(task.id) && (task.repeat_days !== null || !isDone(street, task)))
    .map((task) => ({ task, day: nextDay(task, today) }))
    .filter(({ day }) => day > tomorrow)
    .sort((a, b) => a.day.localeCompare(b.day))
}

export type AllTasks = {
  /** One-time tasks, first due first. One ticked today stays until the day is over. */
  once: { task: Task; done: boolean }[]
  /** Repeating ones in the order they were made, with the day they come up next: today, or later. */
  repeating: { task: Task; day: Day; done: boolean }[]
  /** One-time tasks finished before today, the last one first. */
  finished: { task: Task; day: Day }[]
}

export function allTasks(street: Street, today: Day): AllTasks {
  const doneDays = daysByTask(street)
  const all: AllTasks = { once: [], repeating: [], finished: [] }
  for (const task of street.tasks) {
    const days = doneDays.get(task.id)
    const done = days?.has(today) ?? false
    const [day] = days ?? []
    if (task.repeat_days !== null) {
      all.repeating.push({ task, done, day: done || fallsOn(task, today) ? today : nextDay(task, today) })
    } else if (day === undefined || done) all.once.push({ task, done })
    else all.finished.push({ task, day })
  }
  all.once.sort((a, b) => a.task.due.localeCompare(b.task.due))
  all.finished.sort((a, b) => b.day.localeCompare(a.day))
  return all
}

/** 'Nothing to do', '3 to do, 2 repeating' */
export function tasksLine(street: Street, today: Day): string {
  const { once, repeating } = allTasks(street, today)
  const open = once.filter(({ done }) => !done).length
  const parts = [open > 0 && `${open} to do`, repeating.length > 0 && `${repeating.length} repeating`]
  return parts.filter(Boolean).join(', ') || 'Nothing to do'
}

function nextDay(task: Task, today: Day): Day {
  if (task.repeat_days === null) return task.due
  let day = task.due > today ? task.due : addDays(today, 1)
  while (!fallsOn(task, day)) day = addDays(day, 1)
  return day
}

function isDone(street: Street, task: Task) {
  return street.done.some(({ task_id }) => task_id === task.id)
}

function daysByTask(street: Street) {
  const days = new Map<string, Set<Day>>()
  for (const { task_id, day } of street.done) {
    days.set(task_id, (days.get(task_id) ?? new Set()).add(day))
  }
  return days
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** 'Every day', 'Weekdays', 'Every Sunday', 'Mon, Wed, Fri', 'Every month' */
export function repeats(days: string): string {
  if (days === 'month' || days === 'year') return `Every ${days}`
  if (days.length === 7) return 'Every day'
  if (days === '01234') return 'Weekdays'
  const names = [...days].map((digit) => WEEKDAYS[Number(digit)] ?? '')
  return names.length === 1 ? `Every ${names.join('')}` : names.map((name) => name.slice(0, 3)).join(', ')
}

/** 'yesterday', 'Monday' within a week, otherwise '12 December' */
export function dayFrom(day: Day, today: Day): string {
  if (day === addDays(today, -1)) return 'yesterday'
  if (day === addDays(today, 1)) return 'tomorrow'
  if (day > addDays(today, -7) && day < addDays(today, 7)) return weekdayName(day)
  return dateName(day)
}

type SetDays = Pick<Habit, 'repeat_days'>
/** Whether a habit is meant for a day. One without set days is, any day. */
export const isMeantFor = ({ repeat_days }: SetDays, day: Day) => !repeat_days || repeat_days.includes(String(weekdayOf(day)))

/** The habits of a day: those meant for it, and any that was ticked all the same. */
export const habitsFor = (habits: readonly Habit[], day: Day) =>
  habits.filter((habit) => isMeantFor(habit, day) || habit.days.includes(day))

/** The set days that this week still has. */
const daysAhead = (habit: SetDays, today: Day) =>
  habit.repeat_days ? daysFrom(addDays(today, 1), 6 - weekdayOf(today)).filter((day) => isMeantFor(habit, day)) : []

/** The last weeks of a habit, day by day. Of the days still to come only the set ones are known. */
export function weeksOf(habit: Pick<Habit, 'days' | 'repeat_days'>, today: Day, count: number): Weeks {
  const ticked = new Set(habit.days)
  const ahead = daysAhead(habit, today)
  const first = addDays(mondayOf(today), -7 * (count - 1))
  return Array.from({ length: count }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = addDays(first, week * 7 + weekday)
      if (day > today) return ahead.includes(day) ? 'planned' : null
      return ticked.has(day)
    }),
  )
}

/** Month names, each at the first week that starts in that month. */
export function monthsOf(today: Day, count: number): { week: number; label: string }[] {
  const first = addDays(mondayOf(today), -7 * (count - 1))
  return Array.from({ length: count }, (_, week) => ({ week, label: monthName(addDays(first, week * 7)) }))
    .filter(({ week, label }, _, all) => week > 0 && label !== all[week - 1]?.label)
}

/** '7 Dec', '14 Dec', 'This week' */
export function weekLabels(today: Day, count: number): { week: number; label: string }[] {
  return Array.from({ length: count }, (_, week) => {
    const monday = addDays(mondayOf(today), -7 * (count - 1 - week))
    return { week, label: week === count - 1 ? 'This week' : `${Number(monday.slice(8))} ${monthName(monday)}` }
  })
}

export type Streak = { tickedToday: boolean; thisWeek: number; running: number }

/**
 * Seven a week counts days in a row; fewer counts weeks in a row that reached the target. A day or
 * week that is not over yet never breaks a streak.
 */
export function streakOf(habit: Pick<Habit, 'days' | 'per_week'>, today: Day): Streak {
  const ticked = new Set(habit.days)
  const tickedToday = ticked.has(today)
  const countWeek = (monday: Day) =>
    Array.from({ length: 7 }, (_, n) => addDays(monday, n)).filter((day) => ticked.has(day)).length
  const monday = mondayOf(today)
  const thisWeek = countWeek(monday)

  let running = 0
  if (habit.per_week === 7) {
    for (let day = tickedToday ? today : addDays(today, -1); ticked.has(day); day = addDays(day, -1)) running++
  } else {
    if (thisWeek >= habit.per_week) running++
    for (let week = addDays(monday, -7); countWeek(week) >= habit.per_week; week = addDays(week, -7)) running++
  }
  return { tickedToday, thisWeek, running }
}

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`

/** The line under a habit's name. */
export function streakLine(habit: Pick<Habit, 'days' | 'per_week' | 'repeat_days'>, today: Day): string {
  const { tickedToday, thisWeek, running } = streakOf(habit, today)
  if (habit.per_week === 7) {
    if (tickedToday) return `${plural(running, 'day')} running`
    if (running === 0) return 'Not yet today'
    return `${plural(running, 'day')}, tick to keep it`
  }
  const week = `${thisWeek} of ${habit.per_week}`
  const [next] = daysAhead(habit, today)
  if (next && !isMeantFor(habit, today) && !tickedToday && thisWeek < habit.per_week) return `${week}, next on ${weekdayName(next)}`
  if (running === 0) return `${week} this week`
  return `${week}, ${plural(running, 'week')} running`
}

/** '1 of 3 ticked today' */
export function habitsLine(habits: readonly Habit[], today: Day): string {
  if (habits.length === 0) return 'No habits yet'
  const all = habitsFor(habits, today)
  if (all.length === 0) return 'None for today'
  const ticked = all.filter(({ days }) => days.includes(today)).length
  return ticked === all.length ? 'All ticked today' : `${ticked} of ${all.length} ticked today`
}

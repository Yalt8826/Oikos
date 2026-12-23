import type { Weeks } from '../lit/kit'
import { addDays, dateName, mondayOf, monthName, weekdayName, weekdayOf, type Day } from './days'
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

/** Tasks on neither list, with the day they come up next. Otherwise they could not be found. */
export function tasksLater(street: Street, today: Day): { task: Task; day: Day }[] {
  const tomorrow = addDays(today, 1)
  const listed = new Set(tasksToday(street, today).map(({ task }) => task.id))
  return street.tasks
    .filter((task) => !listed.has(task.id) && (task.repeat_days !== null || !isDone(street, task)))
    .map((task) => ({ task, day: nextDay(task, today) }))
    .filter(({ day }) => day > tomorrow)
    .sort((a, b) => a.day.localeCompare(b.day))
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

/** 'Every day', 'Weekdays', 'Every Sunday', 'Mon, Wed, Fri' */
export function repeats(days: string): string {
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

/** The last weeks of a habit as windows. Days still to come are null. */
export function weeksOf(habit: Pick<Habit, 'days'>, today: Day, count: number): Weeks {
  const lit = new Set(habit.days)
  const first = addDays(mondayOf(today), -7 * (count - 1))
  return Array.from({ length: count }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = addDays(first, week * 7 + weekday)
      return day > today ? null : lit.has(day)
    }),
  )
}

/** Month names for the cornice, at the first week that starts in that month. */
export function monthsOf(today: Day, count: number): { week: number; label: string }[] {
  const first = addDays(mondayOf(today), -7 * (count - 1))
  return Array.from({ length: count }, (_, week) => ({ week, label: monthName(addDays(first, week * 7)) }))
    .filter(({ week, label }, _, all) => week > 0 && label !== all[week - 1]?.label)
}

export type Streak = { litToday: boolean; thisWeek: number; running: number }

/**
 * Seven a week counts days in a row; fewer counts weeks in a row that reached the target. A day or
 * week that is not over yet never breaks a streak.
 */
export function streakOf(habit: Pick<Habit, 'days' | 'per_week'>, today: Day): Streak {
  const lit = new Set(habit.days)
  const litToday = lit.has(today)
  const countWeek = (monday: Day) =>
    Array.from({ length: 7 }, (_, n) => addDays(monday, n)).filter((day) => lit.has(day)).length
  const monday = mondayOf(today)
  const thisWeek = countWeek(monday)

  let running = 0
  if (habit.per_week === 7) {
    for (let day = litToday ? today : addDays(today, -1); lit.has(day); day = addDays(day, -1)) running++
  } else {
    if (thisWeek >= habit.per_week) running++
    for (let week = addDays(monday, -7); countWeek(week) >= habit.per_week; week = addDays(week, -7)) running++
  }
  return { litToday, thisWeek, running }
}

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`

/** The line under a habit's name. short: on Today, where the building is narrow. */
export function streakLine(habit: Pick<Habit, 'days' | 'per_week'>, today: Day, short = false): string {
  const { litToday, thisWeek, running } = streakOf(habit, today)
  if (habit.per_week === 7) {
    if (litToday) return `${plural(running, 'day')} running`
    if (running === 0 || short) return 'Not yet today'
    return `${plural(running, 'day')}, tick to keep it`
  }
  const week = `${thisWeek} of ${habit.per_week}`
  if (short || running === 0) return `${week} this week`
  return `${week}, ${plural(running, 'week')} running`
}

/** 'Gym is lit. Reading is still dark.' for one or two habits, a count for more. */
export function habitsLine(habits: readonly Habit[], today: Day): string {
  const lit = habits.filter(({ days }) => days.includes(today))
  if (habits.length === 0) return 'Nothing built yet.'
  if (lit.length === habits.length) return habits.length === 1 ? 'Lit for today.' : 'All lit for today.'
  if (lit.length === 0 && habits.length > 1) return 'Nothing lit yet today.'
  if (habits.length > 2) return `${lit.length} of ${habits.length} lit today`
  return habits.map(({ name, days }) => `${name} is ${days.includes(today) ? 'lit' : 'still dark'}.`).join(' ')
}

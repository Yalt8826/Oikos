/**
 * A day as 'YYYY-MM-DD'. It runs from 04:00 to 04:00: at 01:30 it is still the evening before, unless
 * that day was ended by hand. Then the next one began at that moment.
 */
export type Day = string
/** Ended_at is UTC, as 'YYYY-MM-DDTHH:MM:SSZ'. */
export type DayEnd = { day: Day; ended_at: string }

const DAY_STARTS = 4

export function dayOf(at: Date, ends: readonly DayEnd[]): Day {
  if (at.getHours() >= DAY_STARTS) return dateOf(at)
  const day = addDays(dateOf(at), -1)
  const ended = ends.find((end) => end.day === day)
  return ended && Date.parse(ended.ended_at) <= at.getTime() ? addDays(day, 1) : day
}

/** A time on such a day. Before 04:00 it is late that night, unless the day had begun by then. */
export function momentOf(day: Day, clock: string, ends: readonly DayEnd[]): Date {
  const on = (date: Day) => new Date(`${date}T${clock}`)
  return dayOf(on(day), ends) === day ? on(day) : on(addDays(day, 1))
}

/** After midnight: the day that still goes on, and can be ended by hand. */
export function dayToEnd(now: Date, ends: readonly DayEnd[]): Day | null {
  const day = dayOf(now, ends)
  return day < dateOf(now) ? day : null
}

/** The date on the calendar, also at 01:30. */
export const dateOf = (at: Date) => format(at.getFullYear(), at.getMonth() + 1, at.getDate())

export function addDays(day: Day, days: number): Day {
  const date = utc(day)
  date.setUTCDate(date.getUTCDate() + days)
  return format(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

/** How many days later the second one is. */
export const daysBetween = (from: Day, to: Day) => Math.round((utc(to).getTime() - utc(from).getTime()) / (24 * 3600_000))

/** Whether an address names a day there is: not '2026-02-30'. */
export const isDay = (text: string) => addDays(text, 0) === text

/** Monday 0 to Sunday 6. */
export function weekdayOf(day: Day): number {
  return (utc(day).getUTCDay() + 6) % 7
}

export function mondayOf(day: Day): Day {
  return addDays(day, -weekdayOf(day))
}

/** The first day of a month, so many months from the one the day is in. */
export function addMonths(day: Day, months: number): Day {
  const date = utc(`${day.slice(0, 7)}-01`)
  date.setUTCMonth(date.getUTCMonth() + months)
  return format(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
}

/** Every day from the first to the last one. */
export function daysFrom(first: Day, count: number): Day[] {
  return Array.from({ length: count }, (_, n) => addDays(first, n))
}

/** Minutes since the midnight a day began with. At 01:30 it is still that day, so 1530. */
export function minutesOn(day: Day, at: Date): number {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return Math.floor((at.getTime() - new Date(year, month - 1, date).getTime()) / 60_000)
}

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const intl = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' })
  return (day: Day) => intl.format(utc(day))
}
/** 'Wednesday' */
export const weekdayName = formatter({ weekday: 'long' })
/** '23 December' */
export const dateName = formatter({ day: 'numeric', month: 'long' })
/** '21 to 27 December', '28 December to 3 January' */
export const spanName = (first: Day, last: Day) =>
  `${first.slice(0, 7) === last.slice(0, 7) ? Number(first.slice(8)) : dateName(first)} to ${dateName(last)}`
/** 'December' in this year, 'Jan 2027' in any other. */
export const monthTitle = (day: Day, today: Day) =>
  day.slice(0, 4) === today.slice(0, 4) ? wholeMonth(day) : `${monthName(day)} ${day.slice(0, 4)}`
/** 'December' */
export const wholeMonth = formatter({ month: 'long' })
/** 'Dec' */
export const monthName = (day: Day) => formatter({ month: 'short' })(day).slice(0, 3)

function utc(day: Day): Date {
  return new Date(`${day}T00:00:00Z`)
}

function format(year: number, month: number, date: number): Day {
  return `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`
}

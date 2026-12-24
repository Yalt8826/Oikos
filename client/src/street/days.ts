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

/** After midnight: the day that still goes on, and can be ended by hand. */
export function dayToEnd(now: Date, ends: readonly DayEnd[]): Day | null {
  const day = dayOf(now, ends)
  return day < dateOf(now) ? day : null
}

const dateOf = (at: Date) => format(at.getFullYear(), at.getMonth() + 1, at.getDate())

export function addDays(day: Day, days: number): Day {
  const date = utc(day)
  date.setUTCDate(date.getUTCDate() + days)
  return format(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

/** Whether an address names a day there is: not '2026-02-30'. */
export const isDay = (text: string) => addDays(text, 0) === text

/** Monday 0 to Sunday 6. */
export function weekdayOf(day: Day): number {
  return (utc(day).getUTCDay() + 6) % 7
}

export function mondayOf(day: Day): Day {
  return addDays(day, -weekdayOf(day))
}

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const intl = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' })
  return (day: Day) => intl.format(utc(day))
}
/** 'Wednesday' */
export const weekdayName = formatter({ weekday: 'long' })
/** '23 December' */
export const dateName = formatter({ day: 'numeric', month: 'long' })
/** 'Dec' */
export const monthName = (day: Day) => formatter({ month: 'short' })(day).slice(0, 3)

function utc(day: Day): Date {
  return new Date(`${day}T00:00:00Z`)
}

function format(year: number, month: number, date: number): Day {
  return `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`
}

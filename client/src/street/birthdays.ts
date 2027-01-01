import type { Day } from './days'
import type { CalendarEvent } from './ops'

/** Where nobody knows the year it counts from this one, a leap year, so 29 February is a day too. */
const SOME_YEAR = 2024

/** The first one, as it is kept: the day someone was born, if the year is known. */
export const firstBirthday = (date: string, month: string, born: number | null): Day =>
  `${born ?? SOME_YEAR}-${month}-${date.padStart(2, '0')}`

/** 'turns 28', if the year is known. Reminder.java says the same. */
export function turns({ born }: Pick<CalendarEvent, 'born'>, day: Day): string {
  const age = born ? Number(day.slice(0, 4)) - born : 0
  return age > 0 ? `turns ${age}` : ''
}

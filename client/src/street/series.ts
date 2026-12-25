import { addDays, weekdayOf, type Day } from './days'
import type { CalendarEvent, EventValues } from './ops'

/** Which days an event takes place on: the same as events.py on the server and Reminder.java on the phone. */

/** How many days it can take to come round again. On weekdays it is a week. */
const LONGEST: Partial<Record<string, number>> = { month: 31, year: 366 }
const skipped = ({ skip }: CalendarEvent): readonly Day[] => skip?.split(' ') ?? []
/** One of so many days in a row is one of its days, whatever is left out. */
const oneIn = (event: CalendarEvent) => (LONGEST[event.repeat_days ?? ''] ?? 7) * (skipped(event).length + 1)

export function takesPlace(event: CalendarEvent, day: Day): boolean {
  if (event.repeat_days === null) return event.day <= day && day <= event.last_day
  if (day < event.day || (event.until !== null && day > event.until) || event.skip?.includes(day)) return false
  return comesRound(event.repeat_days, event.day, day)
}

function comesRound(repeat: string, first: Day, day: Day): boolean {
  if (repeat !== 'month' && repeat !== 'year') return repeat.includes(String(weekdayOf(day)))
  if (repeat === 'year' && day.slice(5, 7) !== first.slice(5, 7)) return false
  const [date, wanted] = [day.slice(8), first.slice(8)]
  // A month that is too short has it on its last day.
  return date === wanted || (date < wanted && addDays(day, 1).endsWith('-01'))
}

/** The first day it takes place on from then on, if there is one. */
export function nextOn(event: CalendarEvent, from: Day): Day | undefined {
  let day = event.day > from ? event.day : from
  if (event.repeat_days === null) return day <= event.last_day ? day : undefined
  for (let left = oneIn(event); left > 0 && (event.until === null || day <= event.until); left--) {
    if (takesPlace(event, day)) return day
    day = addDays(day, 1)
  }
  return undefined
}

/** The last day of one that is over. */
export function lastOn(event: CalendarEvent): Day {
  let day = event.until ?? event.last_day
  for (let left = oneIn(event); left > 0; left--) {
    if (takesPlace(event, day)) return day
    day = addDays(day, -1)
  }
  return event.day
}

export type DaysChange = {
  id: string
  /** This one or, with later, every one from it on. */
  day: Day
  later: boolean
  /** Nothing: those days are deleted. */
  instead: ({ id: string } & EventValues) | null
}

/** Takes days out of a series and puts another event there. change_days in events.py */
export function changeDays(events: readonly CalendarEvent[], { id, day, later, instead }: DaysChange): readonly CalendarEvent[] {
  const series = events.find((event) => event.id === id)
  if (!series || series.repeat_days === null || events.some((event) => event.id === instead?.id)) return events
  const before = addDays(day, -1)
  const cut: CalendarEvent = later
    ? { ...series, until: series.until !== null && series.until < before ? series.until : before }
    : { ...series, skip: [...new Set([...skipped(series), day])].sort().join(' ') }
  const left = events.flatMap((event) => (event !== series ? [event] : nextOn(cut, cut.day) ? [cut] : []))
  if (!instead) return left
  const still = later && instead.repeat_days !== null ? skipped(series).filter((other) => other > day) : []
  return [...left, { ...instead, skip: still.join(' ') || null, actor: 'human' }]
}

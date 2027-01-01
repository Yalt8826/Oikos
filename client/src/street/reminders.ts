import { turns } from './birthdays'
import { clockAt, hoursOf } from './calendar'
import { addDays, dateName, dateOf, daysFrom, type Day } from './days'
import type { CalendarEvent, Op } from './ops'
import { nextOn, takesPlace } from './series'
import { dayFrom } from './views'

/** Whole days have no hour, so theirs counts from this one on the first day. */
const WHOLE_DAYS_FROM = 9 * 60
/** One can be four weeks ahead: Remind in api_events.py */
const FARTHEST_DAYS = 28

/** One that has come, and whose event is not over. */
export type Due = {
  /** Other for another day of the event, and when it is moved: 'lecture 2026-12-28 09:50' */
  key: string
  id: string
  day: Day
  title: string
  text: string
}

/** Reminders.java works out the same, for a phone that is locked: reminders.examples.json holds both to it. */
export function remindersDue(events: readonly CalendarEvent[], now: number): Due[] {
  const today = dateOf(new Date(now))
  return events.flatMap((event) =>
    // From yesterday on, for what goes on past midnight.
    daysOf(event, addDays(today, -1), FARTHEST_DAYS + 2).flatMap((day) => {
      const at = momentOf(event, day)
      if (at === null || at > now || endOf(event, day) <= now) return []
      const key = `${event.id} ${day} ${clockOf(at)}`
      return [{ key, id: event.id, day, title: event.title, text: textOf(event, day, today) }]
    }),
  )
}

/** When it rings next, if it ever does. */
export function nextReminder(event: CalendarEvent, now: number): number | null {
  if (event.remind == null) return null
  const rings = (day: Day | undefined) => {
    const at = day === undefined ? null : momentOf(event, day)
    return at !== null && at > now ? at : null
  }
  if (event.repeat_days === null) return rings(event.day)
  const day = nextOn(event, dateOf(new Date(now + event.remind * 60_000)))
  // The hour of that day may be past, and then it is the one after.
  return rings(day) ?? rings(day && nextOn(event, addDays(day, 1)))
}

/** The event that was just written here. One whose reminder is past already stays silent. */
export function eventIn(op: Op): string | undefined {
  if (op.do === 'add-event') return op.event.id
  if (op.do === 'edit-event') return op.id
  return op.do === 'change-days' ? op.instead?.id : undefined
}

/** The days it begins on, of so many. One that does not repeat has only its own. */
const daysOf = (event: CalendarEvent, from: Day, count: number): Day[] =>
  event.repeat_days === null ? [event.day] : daysFrom(from, count).filter((day) => takesPlace(event, day))

function momentOf(event: CalendarEvent, day: Day): number | null {
  if (event.remind == null) return null
  return wallClock(day, (hoursOf(event)?.from ?? WHOLE_DAYS_FROM) - event.remind)
}

/** A reminder ends when it starts, so its hours come to a whole day: that long it can still ring late. */
function endOf(event: CalendarEvent, day: Day): number {
  const hours = hoursOf(event)
  if (hours) return wallClock(day, hours.to)
  return wallClock(addDays(event.repeat_days === null ? event.last_day : day, 1), 0)
}

/** The minutes can be of another day: below 0, or beyond 24 hours. */
function wallClock(day: Day, minutes: number): number {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return new Date(year, month - 1, date, 0, minutes).getTime()
}
const clockOf = (at: number) => clockAt(new Date(at).getHours() * 60 + new Date(at).getMinutes())

/** '10:00 to 11:00. Hall 2', 'Tomorrow, 14:30 to 16:30', 'Tomorrow, until 2 January', 'Birthday today, turns 28' */
function textOf(event: CalendarEvent, day: Day, today: Day): string {
  const { kind, starts_at, ends_at, last_day, repeat_days, place } = event
  const date = day === today ? 'today' : dayFrom(day, today)
  if (kind === 'birthday') return [`Birthday ${date}`, turns(event, day)].filter(Boolean).join(', ')
  const hours = starts_at === null ? '' : kind === 'reminder' ? starts_at : `${starts_at} to ${ends_at}`
  const until = repeat_days === null && last_day > day ? `until ${dateName(last_day)}` : ''
  const when = [day === today && hours ? '' : date, hours, until].filter(Boolean).join(', ')
  return [when.charAt(0).toUpperCase() + when.slice(1), place].filter(Boolean).join('. ')
}

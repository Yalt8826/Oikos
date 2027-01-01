import { clockAt, hoursOf, NIGHT, planOf } from './calendar'
import { addDays, type Day } from './days'
import type { CalendarEvent, Op, Street, Task } from './ops'

/** What a mouse has hold of in the calendar, on the day it was taken from. */
export type Held = { kind: 'event' | 'task' | 'meal'; id: string; day: Day }
/** Minutes since the midnight that day began with, so 1470 is half past midnight, late that night. */
export type Place = { day: Day; from: number }

/** As it is written on its element. */
export const heldName = ({ kind, id, day }: Held) => `${kind}:${id}:${day}`
export function heldFrom(name: string): Held {
  const [kind, id = '', day = ''] = name.split(':')
  return { kind: kind === 'task' || kind === 'meal' ? kind : 'event', id, day }
}

/** Only what is planned: an event with hours, or a one-time task that is still open. */
export const canMove = (one: { event: CalendarEvent } | { task?: Task | undefined; done: boolean }): boolean =>
  'event' in one ? one.event.starts_at !== null : one.task?.repeat_days === null && !one.done

const AN_HOUR = 60
/** What a planned meal or a reminder takes up while it is moved. They have no end. */
const A_MOMENT = 30

/** Its name, and for how many minutes it is planned. */
export function heldOne(street: Street, { kind, id, day }: Held): { title: string; long: number } | null {
  if (kind === 'event') {
    const event = street.events.find((one) => one.id === id)
    const hours = event && hoursOf(event)
    return hours ? { title: event.title, long: event.kind === 'reminder' ? A_MOMENT : hours.to - hours.from } : null
  }
  if (kind === 'meal') {
    const plan = street.planned_meals.find((one) => one.id === id)
    return plan ? { title: plan.text, long: A_MOMENT } : null
  }
  const task = street.tasks.find((one) => one.id === id)
  if (!task) return null
  const plan = planOf(task, day)
  return { title: task.subject, long: plan ? plan.to - plan.from : AN_HOUR }
}

const DAY = 24 * 60

/** The day it is on there: an event goes by the date, a task or a meal by the day that ends at 04:00. */
export const landsOn = ({ kind }: Held, { day, from }: Place): Day =>
  addDays(day, Math.floor((from - (kind === 'event' ? 0 : NIGHT)) / DAY))

/** What puts it there. Nothing if it is there already, or if a task or a meal would be planned for a day that is over. */
export function moveOp(street: Street, held: Held, to: Place, today: Day, newId: string): Op | null {
  const one = heldOne(street, held)
  if (!one) return null
  const hours = { starts_at: clockAt(to.from), ends_at: clockAt(to.from + one.long) }
  const day = landsOn(held, to)
  if (held.kind === 'meal') {
    const plan = street.planned_meals.find(({ id }) => id === held.id)
    const at = hours.starts_at
    return day < today || (plan?.day === day && plan.at === at) ? null : { do: 'edit-plan', id: held.id, change: { day, at } }
  }
  if (held.kind === 'task') {
    const task = street.tasks.find(({ id }) => id === held.id)
    const same = task?.due === day && task.starts_at === hours.starts_at
    return same || day < today ? null : { do: 'edit-task', id: held.id, change: { due: day, ...hours } }
  }
  const event = street.events.find(({ id }) => id === held.id)
  if (!event || (day === held.day && hours.starts_at === event.starts_at)) return null
  const there = { day, last_day: day, ...hours, ...(event.kind === 'reminder' ? { ends_at: hours.starts_at } : {}) }
  if (event.repeat_days === null) return { do: 'edit-event', id: event.id, change: there }
  const { actor: _, skip: __, ...values } = event
  const instead = { ...values, ...there, id: newId, repeat_days: null, until: null }
  return { do: 'change-days', id: event.id, day: held.day, later: false, instead }
}

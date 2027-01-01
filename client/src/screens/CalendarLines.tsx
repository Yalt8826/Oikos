import { Icon } from '../parts/Icon'
import { TickBox } from '../parts/TickBox'
import { activitiesOn } from '../street/activities'
import { eventsOn, habitsOn, plannedOn, planOf, tasksOn, type DayTask, type Past } from '../street/calendar'
import type { Day } from '../street/days'
import { canMove, heldName } from '../street/moving'
import type { Activity, CalendarEvent, Street } from '../street/ops'
import type { Kind } from './Calendar'

export type Seen = { street: Street; past: Past; today: Day; hidden: ReadonlySet<Kind> }

/** Everything of a day, without the kinds that are left out. */
export const thingsOn = ({ street, past, today, hidden }: Seen, day: Day) => ({
  day,
  events: hidden.has('events') ? [] : eventsOn(street, day),
  activities: hidden.has('activities') ? [] : activitiesOn(street, day),
  tasks: hidden.has('tasks') ? [] : tasksOn(street, past, day, today),
  habits: hidden.has('habits') ? [] : habitsOn(street, day, today),
  plans: hidden.has('meals') ? [] : plannedOn(street, day, today),
})

export const hasHour = ({ task }: DayTask, day: Day) => task !== undefined && planOf(task, day) !== null
/** What a mouse takes hold of, to plan it for an hour. */
export const heldTask = (item: DayTask, day: Day) => (canMove(item) ? heldName({ kind: 'task', id: item.id, day }) : undefined)

/** So many lines fit into a day. */
export const LINES = 4

type Props = {
  events: readonly CalendarEvent[]
  activities: readonly Activity[]
  tasks: readonly DayTask[]
  /** Left out on a phone, where a tap anywhere opens the day. */
  onEvent?: ((event: CalendarEvent) => void) | undefined
  onActivity?: ((activity: Activity) => void) | undefined
  /** The day, where its tasks can be dragged onto an hour. */
  dragFrom?: Day | undefined
}

/** A day's things by name, a line for each, and then how many more there are. */
export function Lines({ events, activities, tasks, onEvent, onActivity, dragFrom }: Props) {
  const named = events.length + activities.length
  const lines = named + tasks.length
  const room = lines > LINES ? LINES - 1 : LINES
  return (
    <>
      {events.slice(0, room).map((event) => (
        <Line key={event.id} isWhole={event.starts_at === null} onOpen={onEvent && (() => onEvent(event))}>
          {event.starts_at && <time>{event.starts_at}</time>}
          {event.kind === 'birthday' && <Icon name="birthday" size={16} weight={2.2} />}
          <span>{event.title}</span>
        </Line>
      ))}
      {activities.slice(0, Math.max(0, room - events.length)).map((activity) => (
        <Line key={activity.id} onOpen={onActivity && (() => onActivity(activity))}>
          <Icon name={activity.kind} size={16} weight={2.2} />
          <span>{activity.title}</span>
        </Line>
      ))}
      {tasks.slice(0, Math.max(0, room - named)).map((item) => (
        <span key={item.id} className="line of-tasks" data-done={item.done || undefined} data-held={dragFrom && heldTask(item, dragFrom)}>
          <TickBox mark={item.done ? 'done' : 'open'} />
          <span>{item.subject}</span>
        </span>
      ))}
      {lines > room && <span className="line rest">{lines - room} more</span>}
    </>
  )
}

type LineProps = { isWhole?: boolean; onOpen: (() => void) | undefined; children: React.ReactNode }
function Line({ isWhole, onOpen, children }: LineProps) {
  const about = { className: 'line of-calendar', 'data-whole': isWhole || undefined, children }
  return onOpen ? <button type="button" {...about} onClick={onOpen} /> : <span {...about} />
}

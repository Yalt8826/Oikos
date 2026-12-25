import { Icon } from '../parts/Icon'
import { TickBox } from '../parts/TickBox'
import { activitiesOn } from '../street/activities'
import { eventsOn, habitsOn, tasksOn, type DayTask, type Past } from '../street/calendar'
import type { Day } from '../street/days'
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
})

/** So many lines fit into a day. */
export const LINES = 4

type Props = {
  events: readonly CalendarEvent[]
  activities: readonly Activity[]
  tasks: readonly DayTask[]
  /** Left out on a phone, where a tap anywhere opens the day. */
  onEvent?: ((event: CalendarEvent) => void) | undefined
  onActivity?: ((activity: Activity) => void) | undefined
}

/** A day's things by name, a line for each, and then how many more there are. */
export function Lines({ events, activities, tasks, onEvent, onActivity }: Props) {
  const named = events.length + activities.length
  const lines = named + tasks.length
  const room = lines > LINES ? LINES - 1 : LINES
  return (
    <>
      {events.slice(0, room).map((event) => (
        <Line key={event.id} isWhole={event.starts_at === null} onOpen={onEvent && (() => onEvent(event))}>
          {event.starts_at && <time>{event.starts_at}</time>}
          <span>{event.title}</span>
        </Line>
      ))}
      {activities.slice(0, Math.max(0, room - events.length)).map((activity) => (
        <Line key={activity.id} onOpen={onActivity && (() => onActivity(activity))}>
          <Icon name={activity.kind} size={16} weight={2.2} />
          <span>{activity.title}</span>
        </Line>
      ))}
      {tasks.slice(0, Math.max(0, room - named)).map(({ id, subject, done }) => (
        <span key={id} className="line of-tasks" data-done={done || undefined}>
          <TickBox mark={done ? 'done' : 'open'} />
          <span>{subject}</span>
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

import { useMemo } from 'react'
import { Icon } from '../parts/Icon'
import { TickBox } from '../parts/TickBox'
import { activitiesOn } from '../street/activities'
import { eventsOn, habitsOn, tasksOn, type Past } from '../street/calendar'
import { dateName, weekdayName, type Day } from '../street/days'
import type { Activity, CalendarEvent, Street } from '../street/ops'
import type { Kind } from './Calendar'

type Days = { day: Day; grid: readonly Day[]; today: Day; onDay: (day: Day) => void }
type Props = Days & {
  street: Street
  past: Past
  hidden: ReadonlySet<Kind>
  wide: boolean
  onEvent: (event: CalendarEvent, day: Day) => void
  onActivity: (activity: Activity) => void
}

/** So many lines fit into a day on a PC. */
const LINES = 4
const things = (count: number, one: string, many = `${one}s`) => (count === 0 ? '' : `, ${count} ${count === 1 ? one : many}`)

/** On the phone a mark for each thing, on a PC its name. */
export function Month({ street, past, day, grid, today, hidden, wide, onDay, onEvent, onActivity }: Props) {
  const days = useMemo(
    () =>
      grid.map((date) => ({
        date,
        events: hidden.has('events') ? [] : eventsOn(street, date),
        activities: hidden.has('activities') ? [] : activitiesOn(street, date),
        tasks: hidden.has('tasks') ? [] : tasksOn(street, past, date, today),
        habits: hidden.has('habits') ? [] : habitsOn(street, date, today),
      })),
    [street, past, grid, today, hidden],
  )
  return (
    <div className="month">
      {grid.slice(0, 7).map((date) => (
        <span key={date} aria-hidden="true">
          {weekdayName(date).slice(0, 3)}
        </span>
      ))}
      {days.map(({ date, events, activities, tasks, habits }) => {
        const counted = things(events.length, 'event') + things(activities.length, 'activity', 'activities') + things(tasks.length, 'task')
        const label = `${dateName(date)}${counted}`
        const about = {
          'data-other': !date.startsWith(day.slice(0, 7)) || undefined,
          'aria-current': date === today ? ('date' as const) : undefined,
        }
        if (!wide) {
          return (
            <button key={date} type="button" className="cell" {...about} aria-pressed={date === day} aria-label={label} onClick={() => onDay(date)}>
              <b>{Number(date.slice(8))}</b>
              <EventMarks events={events.length} activities={activities.length} />
              <Marks of="tasks" on={tasks.slice(0, 5).map(({ done }) => done)} />
              <Marks of="habits" on={habits.slice(0, 5).map(({ done }) => done)} />
            </button>
          )
        }
        const named = events.length + activities.length
        const lines = named + tasks.length
        const room = lines > LINES ? LINES - 1 : LINES
        const ticked = habits.filter(({ done }) => done)
        return (
          <div key={date} className="cell" {...about}>
            <button type="button" className="date" aria-label={`Open ${label}`} onClick={() => onDay(date)}>
              <b>{Number(date.slice(8))}</b>
            </button>
            {events.slice(0, room).map((event) => (
              <button key={event.id} type="button" className="line" data-whole={event.starts_at === null || undefined} onClick={() => onEvent(event, date)}>
                {event.starts_at && <time>{event.starts_at}</time>}
                <span>{event.title}</span>
              </button>
            ))}
            {activities.slice(0, Math.max(0, room - events.length)).map((activity) => (
              <button key={activity.id} type="button" className="line" onClick={() => onActivity(activity)}>
                <Icon name={activity.kind} size={16} weight={2.2} />
                <span>{activity.title}</span>
              </button>
            ))}
            {tasks.slice(0, Math.max(0, room - named)).map(({ id, subject, done }) => (
              <span key={id} className="line of-tasks" data-done={done || undefined}>
                <TickBox mark={done ? 'done' : 'open'} />
                <span>{subject}</span>
              </span>
            ))}
            {lines > room && <span className="line rest">{lines - room} more</span>}
            {lines < LINES && ticked.length > 0 && (
              <span className="line of-habits ticked">
                {ticked.map(({ habit }) => (
                  <span key={habit.id}>{habit.name}</span>
                ))}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** A line for each event, a filled square for each activity. Four fit, and there is always one of both. */
function EventMarks({ events, activities }: { events: number; activities: number }) {
  const done = Math.min(activities, Math.max(1, 4 - events))
  return (
    <span className="marks of-calendar">
      {Array.from({ length: Math.min(events, 4 - done) }, (_, n) => (
        <i key={n} />
      ))}
      {Array.from({ length: done }, (_, n) => (
        <i key={`done-${n}`} data-done />
      ))}
    </span>
  )
}

/** Filled: done. */
function Marks({ of, on }: { of: 'tasks' | 'habits'; on: readonly boolean[] }) {
  return (
    <span className={`marks of-${of}`}>
      {on.map((done, n) => (
        <i key={n} data-done={done || undefined} />
      ))}
    </span>
  )
}

/** Beside the page on a PC, to get to another day. */
export function MiniMonth({ day, grid, today, onDay }: Days) {
  return (
    <div className="mini-month">
      {grid.map((date) => (
        <button
          key={date}
          type="button"
          aria-pressed={date === day}
          aria-current={date === today ? 'date' : undefined}
          aria-label={`Go to ${dateName(date)}`}
          data-other={!date.startsWith(day.slice(0, 7)) || undefined}
          onClick={() => onDay(date)}
        >
          {Number(date.slice(8))}
        </button>
      ))}
    </div>
  )
}

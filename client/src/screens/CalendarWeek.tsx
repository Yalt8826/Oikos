import { useWide } from '../app'
import type { DayTask } from '../street/calendar'
import { dateName, weekdayName, type Day } from '../street/days'
import type { View } from '../street/store'
import type { Kind } from './Calendar'
import type { Opens } from './CalendarDay'
import { Hours } from './CalendarHours'
import { hasHour, Lines, thingsOn } from './CalendarLines'
import type { Moving } from './dragging'
import { useMealsOf } from './FoodDayPage'

type Props = Opens & {
  view: View
  days: readonly Day[]
  today: Day
  hidden: ReadonlySet<Kind>
  onDay: (day: Day) => void
  onNew: (day: Day, from: string) => void
  moving: Moving | null
}

/** Several days side by side: a week on a PC, three days on a phone. */
export function Week({ view, days, today, hidden, onDay, onNew, moving, ...opens }: Props) {
  const wide = useWide()
  const { street, past } = view
  const without = days.map((day) => {
    const { events, activities, tasks, habits } = thingsOn({ street, past, today, hidden }, day)
    return {
      day,
      events: events.filter(({ starts_at }) => starts_at === null),
      activities: activities.filter(({ starts_at }) => starts_at === null),
      tasks: tasks.filter((task) => !isDaily(task) && !hasHour(task, day)),
      habits,
    }
  })
  const none = without.every((on) => on.events.length + on.activities.length + on.tasks.length + on.habits.length === 0)
  return (
    <div className="week" style={{ '--days': days.length } as React.CSSProperties}>
      <div className="heads">
        {days.map((day) => (
          <Head key={day} {...{ view, day, today }} onOpen={() => onDay(day)} />
        ))}
      </div>
      {!none && (
        <div className="whole-days">
          <span>All day</span>
          {without.map(({ day, habits, ...lines }) => (
            <div key={day} className="cell" onClick={({ target }) => (target as Element).closest('button') || onDay(day)}>
              <Lines
                {...lines}
                dragFrom={wide ? day : undefined}
                onEvent={wide ? (event) => opens.onEvent(event, day) : undefined}
                onActivity={wide ? opens.onActivity : undefined}
              />
              {habits.length > 0 && (
                <span className="squares of-habits">
                  {habits.map(({ habit, done }) => (
                    <span key={habit.id}>
                      <i data-done={done || undefined} />
                      {habit.name}
                    </span>
                  ))}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      <Hours {...{ view, days, today, hidden, onNew, moving }} {...opens} />
    </div>
  )
}

/** One that comes round every day would be in every column. */
const isDaily = ({ task }: DayTask) => task?.repeat_days?.length === 7

type HeadProps = { view: View; day: Day; today: Day; onOpen: () => void }
function Head({ view, day, today, onOpen }: HeadProps) {
  useMealsOf(day, view.street) // for its cups, if it is long past
  return (
    <button type="button" aria-current={day === today ? 'date' : undefined} aria-label={`Open ${weekdayName(day)}, ${dateName(day)}`} onClick={onOpen}>
      {weekdayName(day).slice(0, 3)}
      <b>{Number(day.slice(8))}</b>
    </button>
  )
}

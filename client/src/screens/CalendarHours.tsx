import { useMinutes } from '../app'
import { Icon } from '../parts/Icon'
import { blocksOn, clockAt, hoursShown, sessionsOn } from '../street/calendar'
import { addDays, dateName, minutesOn, weekdayName, type Day } from '../street/days'
import { figure, mealsOf } from '../street/meals'
import type { View } from '../street/store'
import { firstWords } from '../writing'
import type { Kind } from './Calendar'
import type { Opens } from './CalendarDay'
import { thingsOn } from './CalendarLines'

type Props = Opens & {
  view: View
  /** One, or several side by side. */
  days: readonly Day[]
  today: Day
  hidden: ReadonlySet<Kind>
  onNew: (day: Day, from: string) => void
}

/** Days by the clock: what was planned is an outline, what was done is filled. */
export function Hours({ view, days, today, hidden, onNew, ...opens }: Props) {
  const { street, past } = view
  const now = useMinutes()
  const columns = days.map((day) => {
    const { events, activities } = thingsOn({ street, past, today, hidden }, day)
    const sessions = hidden.has('sessions') ? [] : sessionsOn(street, past, day, today)
    const meals = hidden.has('meals') ? [] : mealsOf(street, day)
    return {
      day,
      blocks: blocksOn({ events, activities, sessions }, day, new Date(now)),
      meals: meals.map((meal) => ({ meal, at: minutesOn(day, new Date(meal.eaten_at)) })),
      current: day === today ? minutesOn(day, new Date(now)) : null,
    }
  })
  // All of them show the same hours, so what is side by side is at the same time.
  const { first, last } = hoursShown(
    columns.flatMap(({ blocks, meals, current }) => {
      const points = [...meals.map(({ at }) => at), ...(current === null ? [] : [current])]
      return [...blocks, ...points.map((at) => ({ from: at, to: at }))]
    }),
  )
  return (
    <div className="hours" data-narrow={days.length > 1 || undefined} style={{ height: `calc(var(--hour) * ${last - first})` }}>
      {Array.from({ length: last - first - 1 }, (_, n) => (
        <span key={n} className="hour" aria-hidden="true" style={{ top: `calc(var(--hour) * ${n + 1})` }}>
          {clockAt((first + n + 1) * 60)}
        </span>
      ))}
      {columns.map((column) => (
        <Column key={column.day} {...column} {...{ view, first, last, onNew }} {...opens} withFigures={days.length === 1} />
      ))}
    </div>
  )
}

type ColumnProps = Opens & {
  view: View
  day: Day
  blocks: ReturnType<typeof blocksOn>
  meals: readonly { meal: Parameters<Opens['onMeal']>[0]; at: number }[]
  /** Where now is, on today. */
  current: number | null
  first: number
  last: number
  /** There is room for what a meal had. */
  withFigures: boolean
  onNew: Props['onNew']
}

function Column({ view, day, blocks, meals, current, first, last, withFigures, onNew, onEvent, onActivity, onTask, onMeal }: ColumnProps) {
  const down = (minute: number) => `calc(var(--hour) * ${(minute - first * 60) / 60})`
  const taskOf = (id: string) => view.street.tasks.find((task) => task.id === id)
  return (
    <div
      className="column"
      role="group"
      aria-label={`${weekdayName(day)}, ${dateName(day)}, by the clock`}
      onClick={({ target, currentTarget, clientY }) => {
        if (target !== currentTarget) return
        const { top, height } = currentTarget.getBoundingClientRect()
        const half = first * 60 + Math.floor(((clientY - top) / height) * (last - first) * 2) * 30
        onNew(addDays(day, Math.floor(half / 1440)), clockAt(half))
      }}
    >
      {blocks.map((block) => {
        const { key, title, about, from, to, lane, lanes } = block
        const task = 'session' in block ? taskOf(block.session.task_id) : undefined
        const open =
          'event' in block
            ? () => onEvent(block.event, day)
            : 'activity' in block
              ? () => onActivity(block.activity)
              : task && (() => onTask(task))
        const end = Math.min(to, last * 60)
        return (
          <button
            key={key}
            type="button"
            className={`block ${'event' in block ? 'planned' : 'activity' in block ? 'worked' : 'worked of-tasks'}`}
            data-short={end - from < 50 || undefined}
            style={{ top: down(from), height: `calc(var(--hour) * ${(end - from) / 60})`, left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}
            aria-label={`${title}, ${clockAt(from)} to ${clockAt(to)}`}
            disabled={!open}
            onClick={open}
          >
            <strong>{title}</strong>
            {about && <span>{about}</span>}
          </button>
        )
      })}
      {meals.map(({ meal, at }) => (
        <button
          key={meal.id}
          type="button"
          className="eaten of-food"
          style={{ top: down(at) }}
          aria-label={`Open ${firstWords(meal.text)}`}
          onClick={() => onMeal(meal)}
        >
          {/* Over an event or a session there is only room for the cup. */}
          {withFigures &&
            !blocks.some(({ from, to }) => from < at + 12 && to > at - 12) &&
            (meal.kcal === null ? 'Estimating' : `${figure(meal.kcal)} kcal`)}
          <Icon name="food" size={15} weight={2.2} />
        </button>
      ))}
      {current !== null && <span className="now" style={{ top: down(current) }} />}
    </div>
  )
}

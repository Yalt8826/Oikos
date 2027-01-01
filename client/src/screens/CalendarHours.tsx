import { useMinutes } from '../app'
import { Icon } from '../parts/Icon'
import { blocksOn, clockAt, hoursShown, inTheDay, sessionsOn } from '../street/calendar'
import { addDays, dateName, minutesOn, weekdayName, type Day } from '../street/days'
import { figure, mealsOf } from '../street/meals'
import { canMove, heldName, heldOne } from '../street/moving'
import type { PlannedMeal } from '../street/ops'
import type { View } from '../street/store'
import { firstWords } from '../writing'
import type { Kind } from './Calendar'
import type { Opens } from './CalendarDay'
import { thingsOn } from './CalendarLines'
import type { Moving } from './dragging'

type Props = Opens & {
  view: View
  /** One, or several side by side. */
  days: readonly Day[]
  today: Day
  hidden: ReadonlySet<Kind>
  onNew: (day: Day, from: string) => void
  /** What a mouse has hold of. */
  moving: Moving | null
}

const MIDNIGHT = 24 * 60

/** Days by the clock: what was planned is an outline, what was done is filled. */
export function Hours({ view, days, today, hidden, onNew, moving, ...opens }: Props) {
  const { street, past } = view
  const now = useMinutes()
  const columns = days.map((day) => {
    const { events, activities, tasks, plans } = thingsOn({ street, past, today, hidden }, day)
    const sessions = hidden.has('sessions') ? [] : sessionsOn(street, past, day, today)
    const meals = hidden.has('meals') ? [] : mealsOf(street, day)
    return {
      day,
      blocks: blocksOn({ events, activities, tasks, sessions }, day, new Date(now)),
      meals: meals.map((meal) => ({ meal, at: minutesOn(day, new Date(meal.eaten_at)) })),
      plans: plans.flatMap((plan) => (plan.at === null ? [] : [{ plan, at: inTheDay(plan.at) }])),
      current: day === today ? minutesOn(day, new Date(now)) : null,
    }
  })
  // All of them show the same hours, so what is side by side is at the same time.
  const spans = columns.flatMap(({ blocks, meals, plans, current }) => {
    const points = [...[...meals, ...plans].map(({ at }) => at), ...(current === null ? [] : [current])]
    return [...blocks, ...points.map((at) => ({ from: at, to: at }))]
  })
  // While something is moved the whole evening is there to put it.
  const { first, last } = hoursShown(moving ? [...spans, { from: MIDNIGHT, to: MIDNIGHT }] : spans)
  return (
    <div className="hours" data-narrow={days.length > 1 || undefined} style={{ height: `calc(var(--hour) * ${last - first})` }}>
      {Array.from({ length: last - first - 1 }, (_, n) => (
        <span key={n} className="hour" aria-hidden="true" style={{ top: `calc(var(--hour) * ${n + 1})` }}>
          {clockAt((first + n + 1) * 60)}
        </span>
      ))}
      {columns.map((column) => (
        <Column key={column.day} {...column} {...{ view, today, first, last, onNew, moving }} {...opens} withFigures={days.length === 1} />
      ))}
    </div>
  )
}

/** How the names of a task and its subtask share a block, so that a long one of the task leaves room for the other. */
function sharedBy(minutes: number) {
  // An hour is 46 pixels on a PC and a line about 17.
  const lines = Math.max(2, Math.floor(((minutes / 60) * 46 - 7) / 17))
  const part = lines < 5 ? 1 : 2
  return { title: cutAfter(Math.max(1, lines - part - 1)), part: cutAfter(part), hasRoom: lines > 2 }
}
/** A single line is cut anywhere, or a long second word would leave most of it empty. */
const cutAfter = (lines: number): React.CSSProperties => ({ WebkitLineClamp: lines, ...(lines === 1 ? { wordBreak: 'break-all' } : {}) })
/** From here on, in minutes, two names stand below each other, and at first only just. */
const [TWO_LINES, WITH_EASE] = [42, 60]

type ColumnProps = Opens & {
  view: View
  today: Day
  day: Day
  blocks: ReturnType<typeof blocksOn>
  meals: readonly { meal: Parameters<Opens['onMeal']>[0]; at: number }[]
  plans: readonly { plan: PlannedMeal; at: number }[]
  /** Where now is, on today. */
  current: number | null
  first: number
  last: number
  /** There is room for what a meal had. */
  withFigures: boolean
  onNew: Props['onNew']
  moving: Moving | null
}

function Column({ view, today, day, moving, blocks, meals, plans, current, first, last, withFigures, onNew, ...opens }: ColumnProps) {
  const { onEvent, onActivity, onTask, onMeal, onPlan } = opens
  const down = (minute: number) => `calc(var(--hour) * ${(minute - first * 60) / 60})`
  const taskOf = (id: string) => view.street.tasks.find((task) => task.id === id)
  const height = (from: number, to: number) => `calc(var(--hour) * ${(to - from) / 60})`
  const left = moving && heldName(moving.held)
  const kind = moving?.held.kind
  // Nothing can be planned to be done on a day that is over.
  const there = moving?.to?.day === day && (kind === 'event' || day >= today) ? moving.to : null
  /** Over an event or a session there is only room for the cup. */
  const isFree = (at: number) => !blocks.some(({ from, to }) => from < at + 12 && to > at - 12)
  return (
    <div
      className="column"
      data-day={day}
      data-first={first}
      data-last={last}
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
        const { key, title, part, about, from, to, lane, lanes, isInside, isCovered } = block
        const task = 'session' in block ? taskOf(block.session.task_id) : undefined
        const open =
          'event' in block
            ? () => onEvent(block.event, day)
            : 'activity' in block
              ? () => onActivity(block.activity)
              : 'task' in block
                ? () => onTask(block.task)
                : task && (() => onTask(task))
        const kind = 'event' in block ? 'event' : 'task'
        const rings = 'event' in block && block.event.kind === 'reminder'
        const held = ('event' in block || 'task' in block) && canMove(block) ? heldName({ kind, id: key, day }) : undefined
        const end = Math.min(to, last * 60)
        const inset = isInside ? 4 : 0
        const long = end - from
        const shared = part ? sharedBy(long) : null
        return (
          <button
            key={key}
            type="button"
            className={`block ${'event' in block || 'task' in block ? 'planned' : 'worked'} ${'task' in block || 'session' in block ? 'of-tasks' : ''}`.trim()}
            data-short={long < (part ? TWO_LINES : 50) || undefined}
            data-tight={(part && long >= TWO_LINES && long < WITH_EASE) || undefined}
            data-held={held}
            data-left={(held !== undefined && held === left) || undefined}
            data-done={('done' in block && block.done) || undefined}
            style={{
              top: down(from),
              height: height(from, end),
              left: `calc(${(lane / lanes) * 100}% + ${inset}px)`,
              width: `calc(${100 / lanes}% - ${2 * inset}px)`,
            }}
            aria-label={`${title}${part ? `, ${part}` : ''}, ${clockAt(from)}${rings ? '' : ` to ${clockAt(to)}`}`}
            disabled={!open}
            onClick={open}
          >
            {rings && <Icon name="reminder" size={14} weight={2.4} />}
            {!isCovered && <strong style={shared?.title}>{title}</strong>}
            {part && <em style={shared?.part}>{part}</em>}
            {!isCovered && about && (!shared || shared.hasRoom || long < TWO_LINES) && <span>{about}</span>}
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
          {withFigures && isFree(at) && (meal.kcal === null ? 'Estimating' : `${figure(meal.kcal)} kcal`)}
          <Icon name="food" size={15} weight={2.2} />
        </button>
      ))}
      {plans.map(({ plan, at }) => {
        const held = heldName({ kind: 'meal', id: plan.id, day })
        return (
          <button
            key={plan.id}
            type="button"
            className="eaten planned of-food"
            data-held={held}
            data-middle
            data-left={held === left || undefined}
            style={{ top: down(at) }}
            aria-label={`Open ${firstWords(plan.text)}, planned for ${plan.at}`}
            onClick={() => onPlan(plan)}
          >
            {isFree(at) && <span>{firstWords(plan.text)}</span>}
            <Icon name="food" size={15} weight={2.2} />
          </button>
        )
      })}
      {moving && there && (
        <div
          className={`block planned moving ${kind === 'task' ? 'of-tasks' : kind === 'meal' ? 'of-food' : ''}`}
          data-short={moving.long < 50 || undefined}
          style={{ top: down(there.from), height: height(there.from, there.from + moving.long), left: 0, width: '100%' }}
        >
          <strong>{heldOne(view.street, moving.held)?.title}</strong>
          <span>
            {clockAt(there.from)}
            {moving.long >= 50 && ` to ${clockAt(there.from + moving.long)}`}
          </span>
        </div>
      )}
      {current !== null && <span className="now" style={{ top: down(current) }} />}
    </div>
  )
}

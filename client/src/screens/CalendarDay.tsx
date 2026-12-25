import { useMinutes, useWide } from '../app'
import { ActivityRow } from '../parts/ActivityRow'
import { EventRow } from '../parts/EventRow'
import { Icon } from '../parts/Icon'
import { Section } from '../parts/Section'
import { StuckButtons } from '../parts/StuckButtons'
import { ComingRow } from '../parts/TaskRow'
import { TickBox } from '../parts/TickBox'
import { activitiesOn, timeIn } from '../street/activities'
import { blocksOn, clockAt, eventsOn, habitsOn, hoursOf, hoursShown, sessionsOn, tasksOn, workedOn, type DayTask } from '../street/calendar'
import { addDays, dateName, minutesOn, type Day } from '../street/days'
import { didntSave, markOf, tickInQueue } from '../street/marks'
import { figure, mealsOf, totals } from '../street/meals'
import type { Activity, CalendarEvent, Habit, Meal, Task } from '../street/ops'
import type { View } from '../street/store'
import { tickHabit, tickTask } from '../timer'
import { firstWords } from '../writing'
import type { Kind } from './Calendar'
import { Meals } from './Food'
import { TickableTask } from './TickableTask'
import { agentName, joinLines, taskLine, todayLine } from './words'

export type Opens = {
  /** With the day it was tapped on: one that repeats has many. */
  onEvent: (event: CalendarEvent, day: Day) => void
  onActivity: (activity: Activity) => void
  onTask: (task: Task) => void
  onMeal: (meal: Meal) => void
}
type Props = Opens & { view: View; day: Day; today: Day; hidden: ReadonlySet<Kind> }
type ListsProps = Props & {
  /** What was eaten then is still being fetched. */
  coming: boolean
}

/** Everything of one day, each kind under its own heading. */
export function DayLists({ view, day, today, hidden, coming, onEvent, onActivity, onTask, onMeal }: ListsProps) {
  const { street, past } = view
  const now = useMinutes()
  const events = hidden.has('events') ? [] : eventsOn(street, day)
  const activities = hidden.has('activities') ? [] : activitiesOn(street, day)
  const tasks = hidden.has('tasks') ? [] : tasksOn(street, past, day, today)
  const habits = hidden.has('habits') ? [] : habitsOn(street, day, today)
  const meals = hidden.has('meals') ? [] : mealsOf(street, day)
  const sessions = sessionsOn(street, past, day, today)
  const worked = workedOn(sessions)
  const { kcal, waiting } = totals(meals)
  if (events.length + activities.length + tasks.length + habits.length + meals.length === 0) {
    if (coming) return null
    return <p className="card nothing">{day < today ? 'Nothing is known of this day.' : 'Nothing on this day yet.'}</p>
  }
  return (
    <>
      {events.length > 0 && (
        <Section of="calendar" icon="calendar" title="Events">
          <ul className="card">
            {events.map((event) => (
              <EventRow key={event.id} event={event} over={day === today && isOver(event, day, now)} onOpen={() => onEvent(event, day)} />
            ))}
          </ul>
        </Section>
      )}
      {activities.length > 0 && (
        <Section of="calendar" icon="played" title="Activities" note={timeIn(activities)}>
          <ul className="card">
            {activities.map((activity) => (
              <ActivityRow key={activity.id} activity={activity} onOpen={() => onActivity(activity)} />
            ))}
          </ul>
        </Section>
      )}
      {tasks.length > 0 && (
        <Section of="tasks" icon="tasks" title="Tasks" note={worked && `${worked} worked`}>
          <ul className="card">
            {tasks.map(({ id, subject, done, task, today: item }) => {
              const line = item ? todayLine(item, street.habits, today) : task ? taskLine(task, street.habits) : ''
              const meta = joinLines(line, workedOn(sessions, id))
              return task && day === today ? (
                <TickableTask key={id} {...{ view, task, day, done }} line={meta} onOpen={() => onTask(task)} />
              ) : (
                <ComingRow
                  key={id}
                  {...{ subject, meta, done }}
                  by={task ? agentName(task.actor) : ''}
                  onOpen={task && (() => onTask(task))}
                />
              )
            })}
          </ul>
        </Section>
      )}
      {habits.length > 0 && (
        <Section of="habits" icon="habits" title="Habits">
          <ul className="card">
            {habits.map(({ habit, done }) => (
              <HabitRow key={habit.id} {...{ view, habit, done }} today={day === today ? today : undefined} />
            ))}
          </ul>
        </Section>
      )}
      {meals.length > 0 && (
        <Section of="food" icon="food" title="Food" note={joinLines(kcal === null ? '' : `${figure(kcal)} kcal`, waiting ? `${waiting} estimating` : '')}>
          <Meals meals={meals} today={day} onMeal={onMeal} />
        </Section>
      )}
    </>
  )
}

export function isOver(event: CalendarEvent, day: Day, now: number): boolean {
  const hours = hoursOf(event)
  return hours !== null && hours.to <= minutesOn(day, new Date(now))
}

/** Ticked on the day itself; a day that is over only says so. */
function HabitRow({ view, habit, done, today }: { view: View; habit: Habit; done: boolean; today: Day | undefined }) {
  const unsent = today === undefined ? undefined : tickInQueue(view.queue, { task: habit.task_id, habit: habit.id }, today)
  const mark = markOf(done, unsent, view)
  return (
    <li className="habit-row">
      <span>
        {habit.name}
        {mark === 'stuck' && unsent && <small>{didntSave(unsent.op)}</small>}
      </span>
      {mark === 'stuck' && unsent ? (
        <StuckButtons item={unsent} />
      ) : !today ? (
        <span className="stamped">DONE</span>
      ) : (
        <button
          type="button"
          className={done ? undefined : 'outlined'}
          aria-pressed={done}
          aria-label={done ? `${habit.name}: done today, tap to undo` : `Tick ${habit.name} for today`}
          onClick={() => tickHabit(view, habit, today)}
        >
          {done ? <span className="stamped">{mark === 'queued' ? 'WILL SYNC' : 'DONE'}</span> : 'Tick'}
        </button>
      )}
    </li>
  )
}

type HoursProps = Props & { onNew: (day: Day, from: string) => void }

/** The day by the clock: what was planned is an outline, what was done is filled. */
export function Hours({ view, day, today, hidden, onEvent, onActivity, onTask, onMeal, onNew }: HoursProps) {
  const { street, past } = view
  const wide = useWide()
  const now = useMinutes()
  const events = hidden.has('events') ? [] : eventsOn(street, day)
  const activities = hidden.has('activities') ? [] : activitiesOn(street, day)
  const sessions = hidden.has('sessions') ? [] : sessionsOn(street, past, day, today)
  const blocks = blocksOn({ events, activities, sessions }, day, new Date(now))
  const meals = (hidden.has('meals') ? [] : mealsOf(street, day)).map((meal) => ({ meal, at: minutesOn(day, new Date(meal.eaten_at)) }))
  const current = day === today ? minutesOn(day, new Date(now)) : null
  const points = [...meals.map(({ at }) => at), ...(current === null ? [] : [current])]
  const { first, last } = hoursShown([...blocks, ...points.map((at) => ({ from: at, to: at }))])
  const down = (minute: number) => `calc(var(--hour) * ${(minute - first * 60) / 60})`
  const taskOf = (id: string) => street.tasks.find((task) => task.id === id)
  return (
    <>
      <WholeDay
        {...{ view, day, today, onEvent, onActivity, onTask }}
        events={events.filter(({ starts_at }) => starts_at === null)}
        activities={activities.filter(({ starts_at }) => starts_at === null)}
        withLists={!wide}
      />
      <div className="hours" style={{ height: `calc(var(--hour) * ${last - first})` }}>
        {Array.from({ length: last - first - 1 }, (_, n) => (
          <span key={n} className="hour" aria-hidden="true" style={{ top: down((first + n + 1) * 60) }}>
            {clockAt((first + n + 1) * 60)}
          </span>
        ))}
        <div
          className="column"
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
              {!blocks.some(({ from, to }) => from < at + 12 && to > at - 12) &&
                (meal.kcal === null ? 'Estimating' : `${figure(meal.kcal)} kcal`)}
              <Icon name="food" size={15} weight={2.2} />
            </button>
          ))}
          {current !== null && <span className="now" style={{ top: down(current) }} />}
        </div>
      </div>
    </>
  )
}

type WholeDayProps = Pick<Props, 'view' | 'day' | 'today' | 'onEvent' | 'onActivity' | 'onTask'> & {
  events: readonly CalendarEvent[]
  activities: readonly Activity[]
  /** The tasks and habits too. On a PC they are listed beside the hours. */
  withLists: boolean
}

/** What has a day but no hour. On today a tap ticks it. */
function WholeDay({ view, day, today, events, activities, withLists, onEvent, onActivity, onTask }: WholeDayProps) {
  const { street, past } = view
  const tasks = withLists ? tasksOn(street, past, day, today) : []
  const habits = withLists ? habitsOn(street, day, today) : []
  if (events.length + activities.length + tasks.length + habits.length === 0) return null
  const tap = ({ task, done }: DayTask) => {
    if (!task) return undefined
    return day === today ? () => tickTask(view, task, done, day) : () => onTask(task)
  }
  return (
    <div className="whole-day" role="group" aria-label={`${dateName(day)}, without an hour`}>
      {events.map((event) => (
        <button key={event.id} type="button" className="planned" onClick={() => onEvent(event, day)}>
          {event.title}
        </button>
      ))}
      {activities.map((activity) => (
        <button key={activity.id} type="button" className="logged" onClick={() => onActivity(activity)}>
          <Icon name={activity.kind} size={18} weight={2.2} />
          {activity.title}
        </button>
      ))}
      {tasks.map((item) => {
        const unsent = day === today ? tickInQueue(view.queue, { task: item.id }, day) : undefined
        return (
          <button key={item.id} type="button" aria-pressed={item.done} disabled={!tap(item)} onClick={tap(item)}>
            <TickBox mark={markOf(item.done, unsent, view)} />
            {item.subject}
          </button>
        )
      })}
      {habits.map(({ habit, done }) => (
        <button
          key={habit.id}
          type="button"
          className="square"
          aria-pressed={done}
          disabled={day !== today}
          onClick={() => tickHabit(view, habit, today)}
        >
          <i data-done={done || undefined} />
          {habit.name}
        </button>
      ))}
    </div>
  )
}

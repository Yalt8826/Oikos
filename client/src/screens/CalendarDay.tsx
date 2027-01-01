import { useMinutes, useWide } from '../app'
import { ActivityRow } from '../parts/ActivityRow'
import { EventRow } from '../parts/EventRow'
import { Icon } from '../parts/Icon'
import { Section } from '../parts/Section'
import { StuckButtons } from '../parts/StuckButtons'
import { ComingRow } from '../parts/TaskRow'
import { TickBox } from '../parts/TickBox'
import { timeIn } from '../street/activities'
import { alsoWorkedOn, hoursOf, sessionsOn, workedOn, workedOnParts, type DayTask } from '../street/calendar'
import { dateName, minutesOn, type Day } from '../street/days'
import { didntSave, markOf, tickInQueue } from '../street/marks'
import { figure, mealsOf, totals } from '../street/meals'
import type { Activity, CalendarEvent, Habit, Meal, Task } from '../street/ops'
import type { View } from '../street/store'
import { tickHabit, tickTask } from '../timer'
import { firstWords } from '../writing'
import type { Kind } from './Calendar'
import { hasHour, heldTask, thingsOn } from './CalendarLines'
import { Meals, Plans, type PlanOpens } from './Food'
import { TickableTask } from './TickableTask'
import { agentName, joinLines, taskLine, todayLine } from './words'

export type Opens = {
  /** With the day it was tapped on: one that repeats has many. */
  onEvent: (event: CalendarEvent, day: Day) => void
  onActivity: (activity: Activity) => void
  onTask: (task: Task) => void
  onMeal: (meal: Meal) => void
} & PlanOpens
type Props = Opens & { view: View; day: Day; today: Day; hidden: ReadonlySet<Kind> }
type ListsProps = Props & {
  /** What was eaten then is still being fetched. */
  coming: boolean
}

/** Everything of one day, each kind under its own heading. */
export function DayLists({ view, day, today, hidden, coming, onEvent, onActivity, onTask, onMeal, onPlan, onEaten }: ListsProps) {
  const { street, past } = view
  const now = useMinutes()
  const { events, activities, tasks, habits, plans } = thingsOn({ street, past, today, hidden }, day)
  const meals = hidden.has('meals') ? [] : mealsOf(street, day)
  const sessions = sessionsOn(street, past, day, today)
  const alsoWorked = hidden.has('tasks') || hidden.has('sessions') ? [] : alsoWorkedOn(street, tasks, sessions)
  const worked = workedOn(sessions)
  const running = sessions.find(({ ended_at }) => !ended_at)?.task_id
  const { kcal, waiting } = totals(meals)
  const planned = events.length + tasks.length + habits.length + plans.length
  if (planned + activities.length + alsoWorked.length + meals.length === 0) {
    if (coming) return null
    return <p className="card nothing">{day < today ? 'Nothing is known of this day.' : 'Nothing on this day yet.'}</p>
  }
  return (
    <>
      {events.length > 0 && (
        <Section of="calendar" icon="calendar" title="Events">
          <ul className="card">
            {events.map((event) => (
              <EventRow key={event.id} {...{ event, day }} over={day === today && isOver(event, day, now)} onOpen={() => onEvent(event, day)} />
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
      {tasks.length + alsoWorked.length > 0 && (
        <Section of="tasks" icon="tasks" title="Tasks" note={worked && `${worked} worked`}>
          <ul className="card">
            {tasks.map(({ id, subject, done, task, today: item }) => {
              const line = item ? todayLine(item, street.habits, today) : task ? taskLine(task, street.habits, day) : ''
              const meta = joinLines(line, workedOnParts(sessions, id))
              return task && day === today ? (
                <TickableTask key={id} {...{ view, task, day, done }} held={heldTask({ id, subject, done, task }, day)} line={meta} onOpen={() => onTask(task)} />
              ) : (
                <ComingRow
                  key={id}
                  {...{ subject, meta, done }}
                  held={heldTask({ id, subject, done, task }, day)}
                  by={task ? agentName(task.actor) : ''}
                  onOpen={task && (() => onTask(task))}
                />
              )
            })}
            {alsoWorked.map(({ id, subject, task }) => (
              <ComingRow
                key={id}
                subject={subject}
                meta={workedOnParts(sessions, id) || (id === running ? 'Working on it now' : 'Under a minute')}
                by={task ? agentName(task.actor) : ''}
                onOpen={task && (() => onTask(task))}
              />
            ))}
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
      {meals.length + plans.length > 0 && (
        <Section
          of="food"
          icon="food"
          title="Food"
          note={joinLines(kcal === null ? '' : `${figure(kcal)} kcal`, waiting ? `${waiting} estimating` : '', plans.length ? `${plans.length} planned` : '')}
        >
          {plans.length > 0 && <Plans {...{ plans, today, onPlan, onEaten }} />}
          {meals.length > 0 && <Meals meals={meals} today={day} onMeal={onMeal} />}
        </Section>
      )}
    </>
  )
}

export function isOver(event: CalendarEvent, day: Day, now: number): boolean {
  const hours = hoursOf(event)
  return hours !== null && (event.kind === 'reminder' ? hours.from : hours.to) <= minutesOn(day, new Date(now))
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
        done && <span className="stamped">DONE</span>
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

type WholeDayProps = Pick<Props, 'view' | 'day' | 'today' | 'hidden' | 'onEvent' | 'onActivity' | 'onTask' | 'onPlan'>

/** What has a day but no hour. On today a tap ticks it. On a PC tasks, habits and planned meals are listed beside the hours instead. */
export function WholeDay({ view, day, today, hidden, onEvent, onActivity, onTask, onPlan }: WholeDayProps) {
  const wide = useWide()
  const { street, past } = view
  const all = thingsOn({ street, past, today, hidden }, day)
  const events = all.events.filter(({ starts_at }) => starts_at === null)
  const activities = all.activities.filter(({ starts_at }) => starts_at === null)
  const [tasks, habits, plans] = wide
    ? [[], [], []]
    : [all.tasks.filter((task) => !hasHour(task, day)), all.habits, all.plans.filter(({ at }) => at === null)]
  if (events.length + activities.length + plans.length + tasks.length + habits.length === 0) return null
  const tap = ({ task, done }: DayTask) => {
    if (!task) return undefined
    return day === today ? () => tickTask(view, task, done, day) : () => onTask(task)
  }
  return (
    <div className="whole-day" role="group" aria-label={`${dateName(day)}, without an hour`}>
      {events.map((event) => (
        <button key={event.id} type="button" className="planned" onClick={() => onEvent(event, day)}>
          {event.kind === 'birthday' && <Icon name="birthday" size={18} weight={2.2} />}
          {event.title}
        </button>
      ))}
      {activities.map((activity) => (
        <button key={activity.id} type="button" className="logged" onClick={() => onActivity(activity)}>
          <Icon name={activity.kind} size={18} weight={2.2} />
          {activity.title}
        </button>
      ))}
      {plans.map((plan) => (
        <button key={plan.id} type="button" className="planned of-food" onClick={() => onPlan(plan)}>
          <Icon name="food" size={18} weight={2.2} />
          {firstWords(plan.text)}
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

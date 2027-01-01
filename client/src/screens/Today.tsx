import { useMemo } from 'react'
import { newFromAgents, useDayToEnd, useMinutes, useWide } from '../app'
import { By } from '../parts/By'
import { Columns } from '../parts/Columns'
import { EventRow } from '../parts/EventRow'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { StuckButtons } from '../parts/StuckButtons'
import { ComingRow } from '../parts/TaskRow'
import { eventsOn, plannedOn } from '../street/calendar'
import { addDays, dateName, weekdayName, type Day } from '../street/days'
import { didntSave, tickInQueue, waiting } from '../street/marks'
import { figure, mealsLine, mealsOf, totals } from '../street/meals'
import type { CalendarEvent, PlannedMeal, Task } from '../street/ops'
import { quoteFor } from '../street/quotes'
import { onDay, spell, totalOf } from '../street/sessions'
import type { Queued } from '../street/storage'
import type { View } from '../street/store'
import { habitsFor, tasksLater, tasksToday, tasksTomorrow } from '../street/views'
import { subtasksLine } from '../street/subtasks'
import { firstWords } from '../writing'
import { isOver } from './CalendarDay'
import { Plans } from './Food'
import { HabitCards } from './Habits'
import { NewVersion } from './NewVersion'
import { writtenLine } from './Notes'
import { TickableTask } from './TickableTask'
import { LockOff } from './ToLock'
import { ToAgents } from './ToAgents'
import { agentName, capital, joinLines, lostLine, taskLine, todayLine } from './words'
import './Today.css'

type Props = {
  view: View
  today: Day
  onTask: (task: Task) => void
  onEvent: (event: CalendarEvent, day: Day) => void
  onAddTomorrow: () => void
  onNewHabit: () => void
  onTasks: () => void
  onHabits: () => void
  onFood: () => void
  onNewMeal: () => void
  onPlan: (plan: PlannedMeal) => void
  onEaten: (plan: PlannedMeal) => void
  onNotes: () => void
  onNewQuote: () => void
  onAgents: () => void
  onLock: () => void
  onCapture: () => void
  onEndDay: (day: Day) => void
}

/** The day on one page. On a PC all of it is in view, so there it needs no tally. */
export function Today(props: Props) {
  const { view, today, onTask, onEvent, onAddTomorrow, onNewHabit, onTasks, onHabits, onNewQuote, onAgents } = props
  const { onFood, onNewMeal, onPlan, onEaten, onNotes, onLock, onCapture, onEndDay } = props
  const toEnd = useDayToEnd()
  const now = useMinutes()
  const wide = useWide()
  const { street, queue, lostSince, loaded } = view
  const tasks = useMemo(() => tasksToday(street, today), [street, today])
  const tomorrow = useMemo(() => tasksTomorrow(street, today), [street, today])
  const events = useMemo(() => eventsOn(street, today), [street, today])
  const eventsTomorrow = useMemo(() => eventsOn(street, addDays(today, 1)), [street, today])
  const later = useMemo(() => tasksLater(street, today).length, [street, today])
  const quote = useMemo(() => quoteFor(today, street.quotes), [today, street.quotes])
  const news = useMemo(() => newFromAgents(street.changes), [street.changes])
  const timedToday = useMemo(() => onDay(street.sessions, today).filter((s) => s.ended_at), [street.sessions, today])

  const unsent = (id: string) => tickInQueue(queue, { task: id }, today)
  const inRows = new Set(tasks.map(({ task }) => unsent(task.id)?.key))
  // A habit's card has its own Retry, so its tick is listed only once there is a Discard to offer.
  const onCard = ({ op, refusals = 0 }: Queued) => op.do === 'tick-habit' && refusals < 2
  const stuck = queue.filter((item) => item.refused !== undefined && !inRows.has(item.key) && !onCard(item))
  const { habits, notebook } = street
  const newest = notebook.slice(wide ? -3 : -1).toReversed()
  const meals = mealsOf(street, today)
  const eaten = totals(meals)
  const plans = plannedOn(street, today, today)
  const tasksDone = tasks.filter(({ done }) => done).length
  const habitsToday = habitsFor(habits, today)
  const habitsDone = habitsToday.filter(({ days }) => days.includes(today)).length
  const carried = tasks.filter(({ carriedFrom, done }) => carriedFrom && !done).length

  const header = (
    <Header
      of="home"
      title={weekdayName(today)}
      note={dateName(today)}
      trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
    />
  )
  const quoteOfTheDay = (
    <>
      {quote && (
        <figure className="quote">
          <blockquote>{quote.text}</blockquote>
          {quote.author && <figcaption>{quote.author}</figcaption>}
        </figure>
      )}
      {!quote && loaded && (
        <button type="button" className="dashed first-quote" onClick={onNewQuote}>
          Add your first quote
        </button>
      )}
    </>
  )
  const notices = (
    <>
      <NewVersion />
      <LockOff onOpen={onLock} />
      {toEnd && loaded && (
        <section className="card next-day" aria-label="The next day">
          <p>It's past midnight, and still {weekdayName(toEnd)}.</p>
          <button type="button" className="outlined" onClick={() => onEndDay(toEnd)}>
            Start {weekdayName(addDays(toEnd, 1))}
          </button>
        </section>
      )}
      {stuck.length > 0 && (
        <ul className="card unsaved" aria-label="Didn't save">
          {stuck.map((item) => (
            <li className="task-row" key={item.key}>
              <span className="words">
                <span className="subject">{item.about}</span>
                <span className="meta">{joinLines(didntSave(item.op), item.refused ?? '')}</span>
              </span>
              <StuckButtons item={item} />
            </li>
          ))}
        </ul>
      )}

      {news.length > 0 && <ToAgents changes={news} onOpen={onAgents} />}
    </>
  )
  const happening = events.length > 0 && (
    <Section of="calendar" icon="calendar" title="Events" label="Events today">
      <ul className="card">
        {events.map((event) => (
          <EventRow key={event.id} event={event} day={today} over={isOver(event, today, now)} onOpen={() => onEvent(event, today)} />
        ))}
      </ul>
    </Section>
  )
  const tasksToDo = (
    <Section of="tasks" icon="tasks" title="Tasks" note={carried ? `${carried} from before` : ''} label="Tasks today">
      {tasks.length > 0 && (
        <ul className="card">
          {tasks.map((item) => {
            const { task, done } = item
            const spent = totalOf(timedToday.filter((s) => s.task_id === task.id), 0)
            const line = joinLines(
              todayLine(item, habits, today),
              subtasksLine(street, task.id),
              spent >= 60 ? `${capital(spell(spent))} today` : '',
            )
            return (
              <TickableTask key={task.id} {...{ view, task, done, line }} day={today} onOpen={() => onTask(task)} />
            )
          })}
        </ul>
      )}
      {tasks.length === 0 && loaded && <p className="card nothing">No tasks today. Tap + to write one.</p>}
    </Section>
  )
  const habitCards = (
    <Section
      of="habits"
      icon="habits"
      title="Habits"
      note={habitsToday.length === 0 ? '' : habitsDone === habitsToday.length ? 'All ticked' : `${habitsToday.length - habitsDone} to go`}
    >
      {habits.length > 0 && (
        <div className="card">
          <HabitCards view={view} today={today} on={wide ? 'half-year' : 'three-weeks'} onOpen={onHabits} />
        </div>
      )}
      {habits.length === 0 && loaded && (
        <button type="button" className="dashed" onClick={onNewHabit}>
          Add your first habit
        </button>
      )}
    </Section>
  )
  const foodAndNotes = (
    <>
      {loaded && (
        <Section of="food" icon="food" title="Food" note={eaten.waiting > 0 ? `${eaten.waiting} estimating` : ''}>
          {plans.length > 0 && <Plans {...{ plans, today, onPlan, onEaten }} />}
          {meals.length > 0 ? (
            <button type="button" className="newest-note" onClick={onFood}>
              <span className="text">{meals.map(({ text }) => firstWords(text)).join(', ')}</span>
              <span className="meta">{mealsLine(meals)}</span>
            </button>
          ) : (
            <button type="button" className="dashed" onClick={onNewMeal}>
              Log a meal
            </button>
          )}
        </Section>
      )}

      {newest.length > 0 && (
        <Section of="notes" icon="notes" title="Notes" note={notebook.length > 1 ? `The newest of ${notebook.length}` : ''}>
          {newest.map((page) => (
            <button key={page.id} type="button" className="newest-note" onClick={onNotes}>
              <span className="text">{page.text}</span>
              <span className="meta">
                <By name={agentName(page.actor)} after={`${writtenLine(page, today, street.day_ends)}${page.photo ? '. Photo' : ''}`} />
              </span>
            </button>
          ))}
        </Section>
      )}
    </>
  )
  const comingUp = (
    <>
      <Section of="home" icon="today" title={weekdayName(addDays(today, 1))} note="Tomorrow" label="Tomorrow">
        {tomorrow.length + eventsTomorrow.length > 0 && (
          <ul className="card">
            {eventsTomorrow.map((event) => (
              <EventRow key={event.id} event={event} day={addDays(today, 1)} onOpen={() => onEvent(event, addDays(today, 1))} />
            ))}
            {tomorrow.map((task) => (
              <ComingRow
                key={task.id}
                subject={task.subject}
                meta={taskLine(task, habits) || 'Once'}
                by={agentName(task.actor)}
                onOpen={() => onTask(task)}
              />
            ))}
          </ul>
        )}
        <button type="button" className="dashed" onClick={onAddTomorrow}>
          Add for tomorrow
        </button>
      </Section>

      {later > 0 && (
        <button type="button" className="more" onClick={onTasks}>
          {later} more later. See all tasks
        </button>
      )}
    </>
  )

  if (wide) {
    return (
      <main className="screen today">
        {header}
        <Columns>
          <>
            {notices}
            {happening}
            {tasksToDo}
            {comingUp}
          </>
          {habitCards}
          <>
            {quoteOfTheDay}
            {foodAndNotes}
            <button type="button" className="capture" onClick={onCapture}>
              Capture anything
            </button>
          </>
        </Columns>
      </main>
    )
  }
  return (
    <main className="screen today">
      {header}
      {quoteOfTheDay}
      {notices}
      {loaded && (
        <div className="tally">
          <button
            type="button"
            className="of-tasks"
            onClick={onTasks}
            aria-label={`${tasksDone} of ${tasks.length} tasks done today. Open Tasks`}
          >
            <strong>{outOf(tasksDone, tasks.length)}</strong> tasks
          </button>
          <button
            type="button"
            className="of-habits"
            onClick={onHabits}
            aria-label={`${habitsDone} of ${habitsToday.length} habits ticked. Open Habits`}
          >
            <strong>{outOf(habitsDone, habitsToday.length)}</strong> habits
          </button>
          <button type="button" className="of-food" onClick={onFood} aria-label={`${figure(eaten.kcal)} kcal today. Open Food`}>
            <strong>{figure(eaten.kcal)}</strong> kcal
          </button>
          <button type="button" className="of-notes" onClick={onNotes} aria-label={`${notebook.length} notes. Open Notes`}>
            <strong>{notebook.length}</strong> {notebook.length === 1 ? 'note' : 'notes'}
          </button>
        </div>
      )}
      {happening}
      {tasksToDo}
      {habitCards}
      {foodAndNotes}
      {comingUp}
    </main>
  )
}

const outOf = (done: number, all: number) => (all === 0 ? '0' : `${done}/${all}`)

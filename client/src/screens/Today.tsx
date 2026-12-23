import { useMemo } from 'react'
import { store } from '../app'
import { Elapsed } from '../parts/Elapsed'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { ComingRow, TaskRow } from '../parts/TaskRow'
import { addDays, dateName, weekdayName, type Day } from '../street/days'
import { didntSave, markOf, tickInQueue, waiting } from '../street/marks'
import type { Task } from '../street/ops'
import { quoteFor } from '../street/quotes'
import { onDay, runningSession, spell, totalOf } from '../street/sessions'
import type { Queued } from '../street/storage'
import type { View } from '../street/store'
import { tasksLater, tasksToday, tasksTomorrow } from '../street/views'
import { tickTask } from '../timer'
import { HabitCards } from './Habits'
import { NewVersion } from './NewVersion'
import { capital, joinLines, laterLine, lostLine, taskLine, todayLine } from './words'
import './Today.css'

type Props = {
  view: View
  today: Day
  onTask: (task: Task) => void
  onAddTomorrow: () => void
  onNewHabit: () => void
  onHabits: () => void
  onNewQuote: () => void
}

export function Today({ view, today, onTask, onAddTomorrow, onNewHabit, onHabits, onNewQuote }: Props) {
  const { street, queue, lostSince, loaded } = view
  const tasks = useMemo(() => tasksToday(street, today), [street, today])
  const tomorrow = useMemo(() => tasksTomorrow(street, today), [street, today])
  const later = useMemo(() => tasksLater(street, today), [street, today])
  const quote = useMemo(() => quoteFor(today, street.quotes), [today, street.quotes])
  const running = runningSession(street)
  const timedToday = useMemo(() => onDay(street.sessions, today).filter((s) => s.ended_at), [street.sessions, today])

  const unsent = (id: string) => tickInQueue(queue, { task: id }, today)
  const inRows = new Set(tasks.map(({ task }) => unsent(task.id)?.key))
  // A habit's card has its own Retry, so its tick is listed only once there is a Discard to offer.
  const onCard = ({ op, refusals = 0 }: Queued) => op.do === 'tick-habit' && refusals < 2
  const stuck = queue.filter((item) => item.refused !== undefined && !inRows.has(item.key) && !onCard(item))
  const { habits } = street
  const tasksDone = tasks.filter(({ done }) => done).length
  const habitsDone = habits.filter(({ days }) => days.includes(today)).length
  const carried = tasks.filter(({ carriedFrom, done }) => carriedFrom && !done).length

  return (
    <main className="screen today">
      <Header
        of="home"
        title={weekdayName(today)}
        note={dateName(today)}
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />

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

      <NewVersion />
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

      {loaded && (
        <div className="tally">
          <p className="of-tasks">
            <strong>{outOf(tasksDone, tasks.length)}</strong> tasks
          </p>
          <button
            type="button"
            className="of-habits"
            onClick={onHabits}
            aria-label={`${habitsDone} of ${habits.length} habits ticked. Open Habits`}
          >
            <strong>{outOf(habitsDone, habits.length)}</strong> habits
          </button>
        </div>
      )}

      <Section of="tasks" icon="tasks" title="Tasks" note={carried ? `${carried} from before` : ''} label="Tasks today">
        {tasks.length > 0 && (
          <ul className="card">
            {tasks.map((item) => {
              const { task, done } = item
              const waitingTick = unsent(task.id)
              const mark = markOf(done, waitingTick, view)
              const state = mark === 'queued' ? 'Ticked, will sync when online' : ''
              const timing = running?.task_id === task.id ? running : undefined
              const spent = totalOf(timedToday.filter((s) => s.task_id === task.id), 0)
              return (
                <TaskRow
                  key={task.id}
                  subject={task.subject}
                  meta={
                    mark === 'stuck' && waitingTick
                      ? didntSave(waitingTick.op)
                      : joinLines(todayLine(item, habits, today), spent >= 60 ? `${capital(spell(spent))} today` : '', state)
                  }
                  mark={mark}
                  onTick={() => tickTask(view, task, done, today)}
                  onOpen={() => onTask(task)}
                  action={
                    mark === 'stuck' && waitingTick ? (
                      <StuckButtons item={waitingTick} />
                    ) : (
                      timing && (
                        <span className="timer">
                          <Elapsed since={timing.started_at} />
                        </span>
                      )
                    )
                  }
                />
              )
            })}
          </ul>
        )}
        {tasks.length === 0 && loaded && <p className="card nothing">No tasks today. Tap + to write one.</p>}
      </Section>

      <Section
        of="habits"
        icon="habits"
        title="Habits"
        note={habits.length === 0 ? '' : habitsDone === habits.length ? 'All ticked' : `${habits.length - habitsDone} to go`}
      >
        {habits.length > 0 && (
          <div className="card">
            <HabitCards view={view} today={today} on="today" onOpen={onHabits} />
          </div>
        )}
        {habits.length === 0 && loaded && (
          <button type="button" className="dashed" onClick={onNewHabit}>
            Add your first habit
          </button>
        )}
      </Section>

      <Section of="home" icon="today" title={weekdayName(addDays(today, 1))} note="Tomorrow" label="Tomorrow">
        {tomorrow.length > 0 && (
          <ul className="card">
            {tomorrow.map((task) => (
              <ComingRow
                key={task.id}
                subject={task.subject}
                meta={taskLine(task, habits) || 'Once'}
                onOpen={() => onTask(task)}
              />
            ))}
          </ul>
        )}
        <button type="button" className="dashed" onClick={onAddTomorrow}>
          Add for tomorrow
        </button>
      </Section>

      {later.length > 0 && (
        <Section of="home" icon="today" title="Later">
          <ul className="card">
            {later.map(({ task, day }) => (
              <ComingRow
                key={task.id}
                subject={task.subject}
                meta={laterLine(task, day, habits, today)}
                onOpen={() => onTask(task)}
              />
            ))}
          </ul>
        </Section>
      )}
    </main>
  )
}

const outOf = (done: number, all: number) => (all === 0 ? '0' : `${done}/${all}`)

/** Retry, and after a second refusal a way to let go of the change. */
function StuckButtons({ item }: { item: Queued }) {
  return (
    <span className="stuck-buttons">
      {(item.refusals ?? 0) > 1 && (
        <button type="button" className="outlined" onClick={() => void store.drop(item.key)}>
          Discard
        </button>
      )}
      <button type="button" className="outlined" onClick={() => void store.retry(item.key)}>
        Retry
      </button>
    </span>
  )
}

import { useMemo } from 'react'
import { buzz, store } from '../app'
import { SmallBuilding } from '../lit/Building'
import { Header } from '../lit/Header'
import { GRIDS, lookOf } from '../lit/kit'
import { ComingRow, TaskRow } from '../lit/TaskRow'
import { addDays, dateName, weekdayName, weekdayOf, type Day } from '../street/days'
import { didntSave, lightOf, tickInQueue, waiting } from '../street/lights'
import type { Habit, Task } from '../street/ops'
import type { Queued } from '../street/storage'
import type { View } from '../street/store'
import { streakLine, tasksLater, tasksToday, tasksTomorrow, weeksOf } from '../street/views'
import { NewVersion } from './NewVersion'
import { doneLine, joinLines, laterLine, lostLine, taskLine, todayLine } from './words'
import './Today.css'

type Props = {
  view: View
  today: Day
  onTask: (task: Task) => void
  onAddTomorrow: () => void
  onNewHabit: () => void
  onHabits: () => void
}

export function Today({ view, today, onTask, onAddTomorrow, onNewHabit, onHabits }: Props) {
  const { street, queue, lostSince, loaded } = view
  const tasks = useMemo(() => tasksToday(street, today), [street, today])
  const tomorrow = useMemo(() => tasksTomorrow(street, today), [street, today])
  const later = useMemo(() => tasksLater(street, today), [street, today])

  const unsent = (id: string) => tickInQueue(queue, { task: id }, today)
  const inRows = new Set(tasks.map(({ task }) => unsent(task.id)?.key))
  const stuck = queue.filter(({ refused, key }) => refused !== undefined && !inRows.has(key))
  const progress = doneLine(tasks)
  const line = lostSince ? lostLine(lostSince, waiting(queue)) : joinWithComma(dateName(today), progress)

  return (
    <main className="screen today">
      <Header title={weekdayName(today)} line={line} short={lostSince ? 'No connection' : progress}>
        <StreetRow habits={street.habits} view={view} today={today} onNewHabit={onNewHabit} onHabits={onHabits} />
      </Header>

      <NewVersion />
      {stuck.length > 0 && (
        <ul className="task-rows stuck" aria-label="Didn't save">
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

      {tasks.length > 0 && (
        <ul className="task-rows" aria-label="Tasks today">
          {tasks.map((item) => {
            const { task, done } = item
            const waitingTick = unsent(task.id)
            const light = lightOf(done, waitingTick, view)
            const state = light === 'queued' ? 'Ticked, will sync when online' : ''
            return (
              <TaskRow
                key={task.id}
                subject={task.subject}
                meta={
                  light === 'stuck' && waitingTick
                    ? didntSave(waitingTick.op)
                    : joinLines(todayLine(item, street.habits, today), state)
                }
                light={light}
                onTick={() => {
                  buzz()
                  if (light === 'stuck' && waitingTick) void store.retry(waitingTick.key)
                  else void store.change({ do: 'tick-task', id: task.id, day: today, on: !done }, task.subject)
                }}
                onOpen={() => onTask(task)}
                action={light === 'stuck' && waitingTick && <StuckButtons item={waitingTick} />}
              />
            )
          })}
        </ul>
      )}
      {tasks.length === 0 && loaded && (
        <div className="nothing">
          <h2>No tasks today</h2>
          <p>Tap Add task and write one.</p>
        </div>
      )}

      <section className="tomorrow" aria-label="Tomorrow">
        <div className="dawn">
          <Rooftops />
          <h2>{weekdayName(addDays(today, 1))}</h2>
          <p>{tomorrow.length === 0 ? 'Nothing yet' : countThings(tomorrow.length)}</p>
        </div>
        <ul className="task-rows">
          {tomorrow.map((task) => (
            <ComingRow
              key={task.id}
              subject={task.subject}
              meta={taskLine(task, street.habits) || 'Once'}
              onOpen={() => onTask(task)}
            />
          ))}
        </ul>
        <button type="button" className="dashed" onClick={onAddTomorrow}>
          Add for tomorrow
        </button>
      </section>

      {later.length > 0 && (
        <section className="later" aria-label="Later">
          <h2>Later</h2>
          <ul className="task-rows">
            {later.map(({ task, day }) => (
              <ComingRow
                key={task.id}
                subject={task.subject}
                meta={laterLine(task, day, street.habits, today)}
                onOpen={() => onTask(task)}
              />
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

/** Retry, and after a second refusal a way to let go of the change. */
function StuckButtons({ item }: { item: Queued }) {
  return (
    <span className="stuck-buttons">
      {(item.refusals ?? 0) > 1 && (
        <button type="button" onClick={() => void store.drop(item.key)}>
          Discard
        </button>
      )}
      <button type="button" className="retry" onClick={() => void store.retry(item.key)}>
        Retry
      </button>
    </span>
  )
}

type StreetRowProps = Pick<Props, 'view' | 'today' | 'onNewHabit' | 'onHabits'> & { habits: readonly Habit[] }

function StreetRow({ habits, view, today, onNewHabit, onHabits }: StreetRowProps) {
  const buildings = useMemo(
    () => habits.map((habit) => ({ habit, look: lookOf(habit.position), weeks: weeksOf(habit, today, GRIDS.today.weeks) })),
    [habits, today],
  )
  return (
    <div className="street">
      <Rooftops />
      <div className="row">
        {buildings.map(({ habit, look, weeks }) => (
          <SmallBuilding
            key={habit.id}
            name={habit.name}
            status={streakLine(habit, today, true)}
            look={look}
            weeks={weeks}
            weekday={weekdayOf(today)}
            light={lightOf(
              habit.days.includes(today),
              tickInQueue(view.queue, { task: habit.task_id, habit: habit.id }, today),
              view,
            )}
            onOpen={onHabits}
          />
        ))}
        {view.loaded && habits.length < 2 && (
          <button type="button" className="plot" onClick={onNewHabit}>
            {habits.length === 0 ? 'Build your first habit' : 'Build another habit'}
          </button>
        )}
        {view.loaded && habits.length === 0 && <span className="plot" aria-hidden="true" />}
      </div>
    </div>
  )
}

export function Rooftops() {
  return (
    <svg className="skyline" viewBox="0 0 390 86" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 86V26H34V8H70V42H112V18H120V-8H124V18H150V66H196V36H244V14H290V46H322V0H362V30H390V86z" />
    </svg>
  )
}

const countThings = (count: number) => `${count} ${count === 1 ? 'thing' : 'things'} so far`
const joinWithComma = (...parts: string[]) => parts.filter(Boolean).join(', ')

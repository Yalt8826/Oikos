import { useMemo, useState } from 'react'
import { useWide } from '../app'
import { Columns } from '../parts/Columns'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { ComingRow } from '../parts/TaskRow'
import type { Day } from '../street/days'
import { waiting } from '../street/marks'
import type { Task } from '../street/ops'
import { sessionsOf } from '../street/sessions'
import type { View } from '../street/store'
import { subtasksLine } from '../street/subtasks'
import { allTasks, dayFrom } from '../street/views'
import { TickableTask } from './TickableTask'
import { agentName, capital, dueLine, joinLines, lostLine, taskLine, workedLine } from './words'

type Props = { view: View; today: Day; onTask: (task: Task) => void; onNew: () => void }

const FIRST_SHOWN = 5

/** Every task, whatever its day. Today shows only what the day asks for. */
export function Tasks({ view, today, onTask, onNew }: Props) {
  const { street, lostSince, queue, loaded } = view
  const { once, repeating, finished } = useMemo(() => allTasks(street, today), [street, today])
  const wide = useWide()
  const [all, setAll] = useState(false)
  const shown = all ? finished : finished.slice(0, FIRST_SHOWN)
  const open = once.filter(({ done }) => !done).length

  const worked = (task: Task) => joinLines(subtasksLine(street, task.id), workedLine(sessionsOf(street, task.id)))

  return (
    <main className="screen of-tasks">
      <Header
        of="tasks"
        title="Tasks"
        note={open > 0 ? `${open} to do` : ''}
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />
      {loaded && once.length + repeating.length + finished.length === 0 && (
        <p className="card nothing no-tasks">No tasks yet. Tap + to write one.</p>
      )}
      <Columns>
        <>
          {once.length > 0 && (
            <Section of="tasks" icon="tasks" title="To do">
              <ul className="card">
                {once.map(({ task, done }) => {
                  const line = joinLines(dueLine(task, today), worked(task))
                  return task.due > today && !done ? (
                    <ComingRow
                      key={task.id}
                      subject={task.subject}
                      meta={line}
                      by={agentName(task.actor)}
                      onOpen={() => onTask(task)}
                    />
                  ) : (
                    <TickableTask
                      key={task.id}
                      {...{ view, task, done, line }}
                      day={today}
                      onOpen={() => onTask(task)}
                    />
                  )
                })}
              </ul>
            </Section>
          )}
          {wide && (
            <button type="button" className="dashed" onClick={onNew}>
              Add a task
            </button>
          )}
        </>
        <>
          {repeating.length > 0 && (
            <Section of="tasks" icon="repeat" title="Repeating">
              <ul className="card">
                {repeating.map(({ task, day, done }) => {
                  const from = task.due > today ? `From ${dayFrom(task.due, today)}` : ''
                  const line = joinLines(from, taskLine(task, street.habits), worked(task))
                  return day === today ? (
                    <TickableTask
                      key={task.id}
                      {...{ view, task, day, done, line }}
                      onOpen={() => onTask(task)}
                    />
                  ) : (
                    <ComingRow
                      key={task.id}
                      subject={task.subject}
                      meta={line}
                      by={agentName(task.actor)}
                      onOpen={() => onTask(task)}
                    />
                  )
                })}
              </ul>
            </Section>
          )}

          {finished.length > 0 && (
            <Section of="tasks" icon="tick" title="Finished" note="In the last two weeks">
              <ul className="card">
                {shown.map(({ task, day }) => (
                  <TickableTask
                    key={task.id}
                    {...{ view, task, day }}
                    done
                    line={joinLines(capital(dayFrom(day, today)), worked(task))}
                    onOpen={() => onTask(task)}
                  />
                ))}
              </ul>
              {shown.length < finished.length && (
                <button type="button" className="dashed" onClick={() => setAll(true)}>
                  Show all {finished.length}
                </button>
              )}
            </Section>
          )}
        </>
      </Columns>
    </main>
  )
}

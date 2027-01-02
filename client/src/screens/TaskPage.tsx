import { useMemo } from 'react'
import { useWide } from '../app'
import { By } from '../parts/By'
import { Columns } from '../parts/Columns'
import { WorkTime } from '../parts/Elapsed'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { StuckButtons } from '../parts/StuckButtons'
import { Tabs } from '../parts/Tabs'
import { TaskRow } from '../parts/TaskRow'
import { TickBox } from '../parts/TickBox'
import type { Day } from '../street/days'
import { didntSave, markOf, subtaskTick, tickInQueue, waiting } from '../street/marks'
import type { Note, Subtask, Task } from '../street/ops'
import { workOf } from '../street/pomodoro'
import { sessionsOf, writtenOn, type Whole, type Written } from '../street/sessions'
import type { View } from '../street/store'
import { subtasksOf } from '../street/subtasks'
import { allTasks, tasksLater, tasksToday } from '../street/views'
import { tickSubtask, tickTask } from '../timer'
import { TimerBox } from './SessionPage'
import { agentName, doneOn, joinLines, laterLine, lostLine, taskLine, workedLine } from './words'
import { Notes, NotesColumn, Sessions, SessionsColumn } from './WorkLists'
import './TaskPage.css'

type Tab = 'subtasks' | 'sessions' | 'notes'
type Props = {
  view: View
  task: Task
  today: Day
  tab: Tab
  onTab: (tab: Tab) => void
  onBack: () => void
  backTo: string
  onEdit: () => void
  onNewSubtasks: () => void
  onSubtask: (subtask: Subtask) => void
  onSession: (session: Whole) => void
  onNote: (note: Note) => void
  /** For a PC, where all lists are in view and each has its own button. */
  onNewSession: () => void
  onLogSession: () => void
  onNewNote: () => void
  onDiscard: (session: Whole) => void
  /** To the voyage of the session that runs. */
  onShow: () => void
}

/**
 * Its steps, every session and every note. On the phone one list at a time, and the action button
 * adds to it; on a PC beside each other.
 */
export function TaskPage(props: Props) {
  const { view, task, today, tab, onTab, onBack, backTo, onEdit, onNewSubtasks, onSubtask, onSession, onNote } = props
  const { onNewSession, onLogSession, onNewNote, onDiscard, onShow } = props
  const { street, lostSince, queue } = view
  const wide = useWide()
  const sessions = useMemo(() => sessionsOf(street, task.id), [street, task.id])
  const subtasks = useMemo(() => subtasksOf(street, task.id), [street, task.id])
  const written = useMemo(() => writtenOn(street, task.id), [street, task.id])

  const top = (
    <>
      <Header
        of="tasks"
        title={task.subject}
        onBack={onBack}
        backTo={backTo}
        action={
          <button type="button" className="edit" onClick={onEdit}>
            Edit
          </button>
        }
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />
      <DoneLine view={view} task={task} today={today} />
    </>
  )

  if (wide) {
    const going = workOf(view)
    const work = going?.task_id === task.id ? going : undefined
    const done = subtasks.filter(({ done_on }) => done_on !== null).length
    return (
      <main className="screen task-page of-tasks">
        {top}
        <Columns>
          <Section of="tasks" icon="step" title="Subtasks" note={done > 0 ? `${done} of ${subtasks.length} done` : ''}>
            <Subtasks {...{ view, subtasks, sessions, written, today, onSubtask }} onNew={onNewSubtasks} />
            {subtasks.length > 0 && (
              <button type="button" className="dashed" onClick={onNewSubtasks}>
                Add subtasks
              </button>
            )}
          </Section>
          <SessionsColumn
            {...{ sessions, subtasks, today }}
            work={going}
            busyWith={busyWith(view, task)}
            timer={
              work && (
                <TimerBox
                  key={work.session.id}
                  {...{ street, task, work, today, onShow }}
                  onDiscard={() => onDiscard(work.session)}
                />
              )
            }
            onOpen={onSession}
            onNew={onNewSession}
            onLog={onLogSession}
          />
          <NotesColumn {...{ written, subtasks, today, onNote, onSession }} work={going} onNew={onNewNote} />
        </Columns>
      </main>
    )
  }
  return (
    <main className="screen task-page of-tasks">
      {top}

      <Tabs
        label="Subtasks, sessions or notes"
        tabs={[
          { name: 'subtasks', title: 'Subtasks', count: subtasks.length },
          { name: 'sessions', title: 'Sessions', count: sessions.length },
          { name: 'notes', title: 'Notes', count: written.length },
        ]}
        chosen={tab}
        onChoose={onTab}
      >
        {tab === 'subtasks' ? (
          <Subtasks {...{ view, subtasks, sessions, written, today, onSubtask }} onNew={onNewSubtasks} />
        ) : tab === 'sessions' ? (
          <Sessions {...{ sessions, subtasks, today }} work={workOf(view)} busyWith={busyWith(view, task)} onOpen={onSession} onLog={onLogSession} />
        ) : (
          <Notes {...{ written, subtasks, today, onNote, onSession }} work={workOf(view)} />
        )}
      </Tabs>
    </main>
  )
}

/** The tick, for a task that is on today's list or was finished lately; otherwise when it comes up. */
function DoneLine({ view, task, today }: Pick<Props, 'view' | 'task' | 'today'>) {
  const { street, queue } = view
  const isThis = (item: { task: Task }) => item.task.id === task.id
  const listed = tasksToday(street, today).find(isThis)
  const past = listed ? undefined : allTasks(street, today).finished.find(isThis)
  const line = taskLine(task, street.habits, listed ? today : task.due)
  if (!listed && !past) {
    const later = tasksLater(street, today).find(isThis)
    const when = later ? laterLine(task, later.day, street.habits, today) : task.repeat_days === null ? joinLines('Tomorrow', line) : line
    return (
      <p className="done-line">
        <By name={agentName(task.actor)} after={when} />
      </p>
    )
  }
  const done = past !== undefined || listed?.done === true
  const day = past?.day ?? today
  const mark = markOf(done, tickInQueue(queue, { task: task.id }, day), view)
  const words = {
    open: 'Mark done',
    done: doneOn(day, today),
    queued: 'Done, will sync when online',
    stuck: "Didn't save, try again",
  }
  return (
    <div className="done-line">
      <button
        type="button"
        aria-pressed={mark === 'done' || mark === 'queued'}
        onClick={() => tickTask(view, task, done, day)}
      >
        <TickBox mark={mark} />
        {words[mark]}
      </button>
      <span>
        <By name={agentName(task.actor)} after={line} />
      </span>
    </div>
  )
}

/** The name of another task whose timer is running. */
function busyWith(view: View, task: Task): string | undefined {
  const other = workOf(view)
  if (!other || other.task_id === task.id) return undefined
  return view.street.tasks.find(({ id }) => id === other.task_id)?.subject
}

type SubtasksProps = {
  view: View
  subtasks: readonly Subtask[]
  sessions: readonly Whole[]
  written: readonly Written[]
  today: Day
  onSubtask: (subtask: Subtask) => void
  onNew: () => void
}

function Subtasks({ view, subtasks, sessions, written, today, onSubtask, onNew }: SubtasksProps) {
  if (subtasks.length === 0) {
    return (
      <>
        <p className="card nothing">No subtasks yet. Split this into steps, each with its own sessions and notes.</p>
        <button type="button" className="dashed" onClick={onNew}>
          Add subtasks
        </button>
      </>
    )
  }
  const work = workOf(view)
  return (
    <ul className="card">
      {subtasks.map((subtask) => {
        const own = sessions.filter(({ subtask_id }) => subtask_id === subtask.id)
        const notes = written.filter((item) => 'note' in item && item.note.subtask_id === subtask.id).length
        const unsent = subtaskTick(view.queue, subtask.id)
        const mark = markOf(subtask.done_on !== null, unsent, view)
        const stuck = mark === 'stuck' && unsent
        const line = joinLines(
          subtask.done_on ? doneOn(subtask.done_on, today) : '',
          workedLine(own),
          notes > 0 ? `${notes} ${notes === 1 ? 'note' : 'notes'}` : '',
        )
        return (
          <TaskRow
            key={subtask.id}
            subject={subtask.name}
            meta={stuck ? didntSave(unsent.op) : line}
            by={stuck ? '' : agentName(subtask.actor)}
            mark={mark}
            onTick={() => tickSubtask(view, subtask, today)}
            onOpen={() => onSubtask(subtask)}
            action={
              stuck ? (
                <StuckButtons item={unsent} />
              ) : (
                work?.session.subtask_id === subtask.id && (
                  <span className="timer">
                    <WorkTime work={work} />
                  </span>
                )
              )
            }
          />
        )
      })}
    </ul>
  )
}

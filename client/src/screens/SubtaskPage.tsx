import { useWide } from '../app'
import { Columns } from '../parts/Columns'
import { Header } from '../parts/Header'
import { Tabs } from '../parts/Tabs'
import { TickBox } from '../parts/TickBox'
import type { Day } from '../street/days'
import { markOf, subtaskTick, waiting } from '../street/marks'
import type { Note, Subtask, Task } from '../street/ops'
import { workOf } from '../street/pomodoro'
import { sessionsOf, writtenOn, type Whole } from '../street/sessions'
import type { View } from '../street/store'
import { tickSubtask } from '../timer'
import { TimerBox } from './SessionPage'
import { doneOn, lostLine } from './words'
import { Notes, NotesColumn, Sessions, SessionsColumn } from './WorkLists'
import './TaskPage.css'

type Props = {
  view: View
  task: Task
  subtask: Subtask
  today: Day
  tab: 'sessions' | 'notes'
  onTab: (tab: 'sessions' | 'notes') => void
  onBack: () => void
  onEdit: () => void
  onSession: (session: Whole) => void
  onNote: (note: Note) => void
  /** For a PC, where all lists are in view and each has its own button. */
  onNewSession: () => void
  onLogSession: () => void
  onNewNote: () => void
  onDiscard: (session: Whole) => void
  onShow: () => void
}

/** A step of a task, with the sessions and notes that were for it. New ones made here are too. */
export function SubtaskPage(props: Props) {
  const { view, task, subtask, today, tab, onTab, onBack, onEdit, onSession, onNote } = props
  const { onNewSession, onLogSession, onNewNote, onDiscard, onShow } = props
  const { street, lostSince, queue } = view
  const wide = useWide()
  const sessions = sessionsOf(street, task.id, subtask.id)
  const written = writtenOn(street, task.id, subtask.id)
  const done = subtask.done_on !== null
  const mark = markOf(done, subtaskTick(queue, subtask.id), view)
  const words = {
    open: 'Mark done',
    done: doneOn(subtask.done_on ?? today, today),
    queued: 'Done, will sync when online',
    stuck: "Didn't save, try again",
  }
  const going = workOf(view)
  const work = going?.session.subtask_id === subtask.id ? going : undefined
  return (
    <main className="screen task-page of-tasks">
      <Header
        of="tasks"
        title={subtask.name}
        onBack={onBack}
        backTo={task.subject}
        action={
          <button type="button" className="edit" onClick={onEdit}>
            Edit
          </button>
        }
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />
      <div className="done-line">
        <button
          type="button"
          aria-pressed={mark === 'done' || mark === 'queued'}
          onClick={() => tickSubtask(view, subtask, today)}
        >
          <TickBox mark={mark} />
          {words[mark]}
        </button>
        <span className="of-task">{task.subject}</span>
      </div>
      {wide ? (
        <Columns>
          <SessionsColumn
            {...{ sessions, today }}
            work={going}
            busyWith={busyWith(view, subtask)}
            timer={
              work && (
                <TimerBox
                  key={work.session.id}
                  {...{ street, task, work, today, onShow }}
                  onDiscard={() => onDiscard(work.session)}
                  onStep
                />
              )
            }
            onOpen={onSession}
            onNew={onNewSession}
            onLog={onLogSession}
          />
          <NotesColumn {...{ written, today, onNote, onSession }} work={going} onNew={onNewNote} />
        </Columns>
      ) : (
        <Tabs
          label="Sessions or notes"
          tabs={[
            { name: 'sessions', title: 'Sessions', count: sessions.length },
            { name: 'notes', title: 'Notes', count: written.length },
          ]}
          chosen={tab}
          onChoose={onTab}
        >
          {tab === 'sessions' ? (
            <Sessions sessions={sessions} today={today} work={going} busyWith={busyWith(view, subtask)} onOpen={onSession} onLog={onLogSession} />
          ) : (
            <Notes {...{ written, today, onNote, onSession }} work={going} />
          )}
        </Tabs>
      )}
    </main>
  )
}

/** What the timer runs on, if not on this. */
function busyWith(view: View, subtask: Subtask): string | undefined {
  const { street } = view
  const work = workOf(view)
  if (!work || work.session.subtask_id === subtask.id) return undefined
  const other = street.subtasks.find(({ id }) => id === work.session.subtask_id)
  return other?.name ?? street.tasks.find(({ id }) => id === work.task_id)?.subject
}

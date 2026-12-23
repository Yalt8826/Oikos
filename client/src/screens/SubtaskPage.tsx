import { useWide } from '../app'
import { Columns } from '../parts/Columns'
import { Header } from '../parts/Header'
import { Tabs } from '../parts/Tabs'
import { TickBox } from '../parts/TickBox'
import type { Day } from '../street/days'
import { markOf, subtaskTick, waiting } from '../street/marks'
import type { Note, Session, Subtask, Task } from '../street/ops'
import { runningSession, sessionsOf, writtenOn } from '../street/sessions'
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
  onSession: (session: Session) => void
  onNote: (note: Note) => void
  /** For a PC, where all lists are in view and each has its own button. */
  onNewSession: () => void
  onNewNote: () => void
  onDiscard: (session: Session) => void
}

/** A step of a task, with the sessions and notes that were for it. New ones made here are too. */
export function SubtaskPage(props: Props) {
  const { view, task, subtask, today, tab, onTab, onBack, onEdit, onSession, onNote } = props
  const { onNewSession, onNewNote, onDiscard } = props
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
  const running = sessions.find(({ ended_at }) => ended_at === null)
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
            busyWith={busyWith(view, subtask)}
            timer={
              running && (
                <TimerBox
                  key={running.id}
                  {...{ street, task, today }}
                  session={running}
                  onDiscard={() => onDiscard(running)}
                  onStep
                />
              )
            }
            onOpen={onSession}
            onNew={onNewSession}
          />
          <NotesColumn {...{ written, today, onNote, onSession }} onNew={onNewNote} />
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
            <Sessions sessions={sessions} today={today} busyWith={busyWith(view, subtask)} onOpen={onSession} />
          ) : (
            <Notes written={written} today={today} onNote={onNote} onSession={onSession} />
          )}
        </Tabs>
      )}
    </main>
  )
}

/** What the timer runs on, if not on this. */
function busyWith({ street }: View, subtask: Subtask): string | undefined {
  const running = runningSession(street)
  if (!running || running.subtask_id === subtask.id) return undefined
  const other = street.subtasks.find(({ id }) => id === running.subtask_id)
  return other?.name ?? street.tasks.find(({ id }) => id === running.task_id)?.subject
}

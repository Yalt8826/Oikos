import { useMemo, useState } from 'react'
import { By } from '../parts/By'
import { Elapsed } from '../parts/Elapsed'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import '../parts/Log.css'
import { TickBox } from '../parts/TickBox'
import { dayOf, type Day } from '../street/days'
import { markOf, tickInQueue, waiting } from '../street/marks'
import type { Note, Session, Task } from '../street/ops'
import {
  runningSession,
  secondsOf,
  sessionsOf,
  spell,
  totalOf,
  writtenOn,
  type Written,
} from '../street/sessions'
import type { View } from '../street/store'
import { allTasks, dayFrom, tasksLater, tasksToday } from '../street/views'
import { tickTask } from '../timer'
import { agentName, dayTitle, laterLine, lostLine, startOf, taskLine, timeOf } from './words'
import './TaskPage.css'

type Tab = 'sessions' | 'notes'
type Props = {
  view: View
  task: Task
  today: Day
  tab: Tab
  onTab: (tab: Tab) => void
  onBack: () => void
  backTo: string
  onEdit: () => void
  onSession: (session: Session) => void
  onNote: (note: Note) => void
}

const FIRST_SHOWN = 30

/** Two lists: every session of the task, and every note. The action button adds to the one shown. */
export function TaskPage({ view, task, today, tab, onTab, onBack, backTo, onEdit, onSession, onNote }: Props) {
  const { street, lostSince, queue } = view
  const sessions = useMemo(() => sessionsOf(street, task.id), [street, task.id])
  const written = useMemo(() => writtenOn(street, task.id), [street, task.id])
  const counts = { sessions: sessions.length, notes: written.length }

  return (
    <main className="screen task-page of-tasks">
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

      <div className="tabs" role="tablist" aria-label="Sessions or notes">
        {(['sessions', 'notes'] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`tab-${name}`}
            aria-controls="tab-panel"
            aria-selected={name === tab}
            onClick={() => onTab(name)}
          >
            {name === 'sessions' ? 'Sessions' : 'Notes'}
            {counts[name] > 0 && <small>{counts[name]}</small>}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        {tab === 'sessions' ? (
          <Sessions sessions={sessions} today={today} busyWith={busyWith(view, task)} onOpen={onSession} />
        ) : (
          <Notes written={written} today={today} onNote={onNote} onSession={onSession} />
        )}
      </div>
    </main>
  )
}

/** The tick, for a task that is on today's list or was finished lately; otherwise when it comes up. */
function DoneLine({ view, task, today }: Pick<Props, 'view' | 'task' | 'today'>) {
  const { street, queue } = view
  const isThis = (item: { task: Task }) => item.task.id === task.id
  const listed = tasksToday(street, today).find(isThis)
  const past = listed ? undefined : allTasks(street, today).finished.find(isThis)
  const line = taskLine(task, street.habits)
  if (!listed && !past) {
    const later = tasksLater(street, today).find(isThis)
    const when = later ? laterLine(task, later.day, street.habits, today) : line || 'Tomorrow'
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
    done: past ? `Done ${dayFrom(day, today)}` : 'Done today',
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
function busyWith({ street }: View, task: Task): string | undefined {
  const other = runningSession(street)
  if (!other || other.task_id === task.id) return undefined
  return street.tasks.find(({ id }) => id === other.task_id)?.subject
}

type SessionsProps = {
  sessions: Session[]
  today: Day
  busyWith: string | undefined
  onOpen: Props['onSession']
}

function Sessions({ sessions, today, busyWith, onOpen }: SessionsProps) {
  const [all, setAll] = useState(false)
  const shown = all ? sessions : sessions.slice(0, FIRST_SHOWN)
  const past = sessions.filter(({ ended_at }) => ended_at !== null)
  return (
    <>
      {busyWith && <p className="elsewhere">The timer is on {busyWith}. A new session here stops it there.</p>}
      {sessions.length === 0 ? (
        <p className="card nothing">No sessions yet. Each one is kept here with its time and its note.</p>
      ) : (
        <Section
          of="tasks"
          icon="today"
          title="Previous sessions"
          note={past.length > 0 ? `${spell(totalOf(past, 0))} in all` : ''}
        >
          <ul className="card log">
            {shown.map((session) => (
              <li key={session.id}>
                <SessionRow session={session} today={today} onOpen={() => onOpen(session)} />
              </li>
            ))}
          </ul>
          {shown.length < sessions.length && (
            <button type="button" className="dashed" onClick={() => setAll(true)}>
              Show all {sessions.length}
            </button>
          )}
        </Section>
      )}
    </>
  )
}

/** The running one is the first row, and leads to its page. */
function SessionRow({ session, today, onOpen }: { session: Session; today: Day; onOpen: () => void }) {
  const running = session.ended_at === null
  return (
    <button type="button" onClick={onOpen} data-running={running}>
      <span className="when">
        <strong>{running ? 'Running now' : startOf(session, today)}</strong>
        <span className="meta">
          <By
            name={agentName(session.actor)}
            after={session.ended_at === null ? `Started ${timeOf(session.started_at)}` : `Ended ${timeOf(session.ended_at)}`}
          />
        </span>
      </span>
      <span className="long" data-running={running}>
        {running ? <Elapsed since={session.started_at} /> : spell(secondsOf(session, 0))}
      </span>
      {session.note && <span className="text">{session.note}</span>}
    </button>
  )
}

type NotesProps = { written: Written[]; today: Day; onNote: Props['onNote']; onSession: Props['onSession'] }

function Notes({ written, today, onNote, onSession }: NotesProps) {
  if (written.length === 0) return <p className="card nothing">No notes yet. Those written in a session show up here too.</p>
  return (
    <ul className="card log notes">
      {written.map((item) => {
        const session = 'session' in item ? item.session : null
        const running = session?.ended_at === null
        return (
          <li key={session?.id ?? ('note' in item ? item.note.id : '')}>
            <button
              type="button"
              onClick={() => ('note' in item ? onNote(item.note) : onSession(item.session))}
            >
              <span className="text">{item.text}</span>
              <span className="meta">
                <By
                  name={'note' in item ? agentName(item.note.actor) : ''}
                  after={
                    session
                      ? `${startOf(session, today)}. ${running ? 'This session' : `Session of ${spell(secondsOf(session, 0))}`}`
                      : `${dayTitle(dayOf(new Date(item.at)), today)}, ${timeOf(item.at)}`
                  }
                />
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

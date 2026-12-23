import { useEffect, useMemo, useRef, useState } from 'react'
import { store } from '../app'
import { Elapsed, useNow } from '../parts/Elapsed'
import { Writing } from '../parts/Form'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { TickBox } from '../parts/TickBox'
import { dayOf, type Day } from '../street/days'
import { markOf, tickInQueue, waiting } from '../street/marks'
import type { Note, Session, Task } from '../street/ops'
import {
  digits,
  onDay,
  runningSession,
  secondsOf,
  sessionsOf,
  spell,
  stamp,
  totalOf,
  writtenOn,
  type Written,
} from '../street/sessions'
import type { View } from '../street/store'
import { tasksLater, tasksToday } from '../street/views'
import { stopTimer, tickTask } from '../timer'
import { dayTitle, laterLine, lostLine, taskLine, timeOf, timesOf } from './words'
import './TaskPage.css'

type Props = {
  view: View
  task: Task
  today: Day
  onBack: () => void
  onEdit: () => void
  onSession: (session: Session) => void
  onNote: (note: Note) => void
}

const FIRST_SHOWN = 30

export function TaskPage({ view, task, today, onBack, onEdit, onSession, onNote }: Props) {
  const { street, lostSince, queue } = view
  const [tab, setTab] = useState<'timer' | 'notes'>('timer')
  const [draft, setDraft] = useState('')
  const sessions = useMemo(() => sessionsOf(street, task.id), [street, task.id])
  const written = useMemo(() => writtenOn(street, task.id), [street, task.id])
  const running = sessions.find(({ ended_at }) => ended_at === null)

  const addNote = () => {
    const text = draft.trim()
    if (!text) return
    const note = { id: crypto.randomUUID(), task_id: task.id, text, written_at: stamp(new Date()) }
    void store.change({ do: 'add-note', note }, task.subject)
    setDraft('')
  }
  useWhenLeaving(addNote) // going back with a note half typed keeps it

  return (
    <main className="screen task-page of-tasks" data-running={Boolean(running)}>
      <Header
        of="tasks"
        title={task.subject}
        onBack={onBack}
        action={
          <button type="button" className="edit" onClick={onEdit}>
            Edit
          </button>
        }
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />
      <DoneLine view={view} task={task} today={today} />

      <div className="tabs" role="tablist" aria-label="Timer or notes">
        <Tab name="timer" now={tab} onPick={setTab}>
          Timer
        </Tab>
        <Tab name="notes" now={tab} onPick={setTab}>
          Notes{written.length > 0 && <small>{written.length}</small>}
        </Tab>
      </div>

      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        {tab === 'timer' ? (
          <>
            <Clock sessions={sessions} running={running} today={today} busyWith={busyWith(view, task)} />
            {running && <SessionNote key={running.id} session={running} about={task.subject} />}
            {running && sessions.length === 1 ? null : (
              <Sessions sessions={sessions.filter((session) => session !== running)} today={today} onOpen={onSession} />
            )}
          </>
        ) : (
          <>
            <form
              className="new-note"
              onSubmit={(event) => {
                event.preventDefault()
                addNote()
              }}
            >
              <Writing
                label="Write a note"
                hideLabel
                placeholder="Write a note"
                value={draft}
                onChange={setDraft}
                maxLength={5000}
              />
              {draft.trim() && (
                <button type="submit" className="outlined">
                  Add note
                </button>
              )}
            </form>
            <Notes written={written} today={today} onNote={onNote} onSession={onSession} />
          </>
        )}
      </div>

      {running && (
        <button type="button" className="stop" onClick={() => stopTimer(running, task.subject)}>
          Stop and save
          {tab === 'notes' && <Elapsed since={running.started_at} />}
        </button>
      )}
    </main>
  )
}

type TabProps = {
  name: 'timer' | 'notes'
  now: 'timer' | 'notes'
  onPick: (name: 'timer' | 'notes') => void
  children: React.ReactNode
}
function Tab({ name, now, onPick, children }: TabProps) {
  return (
    <button
      type="button"
      role="tab"
      id={`tab-${name}`}
      aria-controls="tab-panel"
      aria-selected={name === now}
      onClick={() => onPick(name)}
    >
      {children}
    </button>
  )
}

/** The tick, for a task that is on today's list; otherwise when it comes up. */
function DoneLine({ view, task, today }: Pick<Props, 'view' | 'task' | 'today'>) {
  const { street, queue } = view
  const listed = tasksToday(street, today).find((item) => item.task.id === task.id)
  const line = taskLine(task, street.habits)
  if (!listed) {
    const later = tasksLater(street, today).find((item) => item.task.id === task.id)
    return <p className="done-line">{later ? laterLine(task, later.day, street.habits, today) : line || 'Tomorrow'}</p>
  }
  const mark = markOf(listed.done, tickInQueue(queue, { task: task.id }, today), view)
  const words = { open: 'Mark done', done: 'Done today', queued: 'Done, will sync when online', stuck: "Didn't save, try again" }
  return (
    <div className="done-line">
      <button
        type="button"
        aria-pressed={mark === 'done' || mark === 'queued'}
        onClick={() => tickTask(view, task, listed.done, today)}
      >
        <TickBox mark={mark} />
        {words[mark]}
      </button>
      <span>{line}</span>
    </div>
  )
}

/** The name of another task whose timer is running. */
function busyWith({ street }: View, task: Task): string | undefined {
  const other = runningSession(street)
  if (!other || other.task_id === task.id) return undefined
  return street.tasks.find(({ id }) => id === other.task_id)?.subject
}

type ClockProps = { sessions: readonly Session[]; running: Session | undefined; today: Day; busyWith: string | undefined }

function Clock({ sessions, running, today, busyWith }: ClockProps) {
  const now = useNow(Boolean(running))
  const ofToday = onDay(sessions, today)
  const doneToday = totalOf(ofToday, now)
  return (
    <div className="clock">
      <strong role="timer" data-running={Boolean(running)}>
        {digits(running ? secondsOf(running, now) : doneToday)}
      </strong>
      <p>
        {running
          ? `Started ${timeOf(running.started_at)}${ofToday.length > 1 ? `, ${spell(doneToday)} today` : ''}`
          : doneToday > 0
            ? 'Today so far'
            : 'Not started today'}
      </p>
      {busyWith && <p>The timer is on {busyWith}. Starting it here stops it there.</p>}
    </div>
  )
}

/** Saves itself: a second after the last letter, and when the page or the session is left. */
function SessionNote({ session, about }: { session: Session; about: string }) {
  const [text, setText] = useState(session.note)
  const save = () => {
    const note = text.trim()
    if (note !== session.note) void store.change({ do: 'edit-session', id: session.id, change: { note } }, about)
  }
  const latest = useWhenLeaving(save)
  useEffect(() => {
    const timer = window.setTimeout(() => latest.current(), 1000)
    return () => window.clearTimeout(timer)
  }, [text, latest])
  return (
    <Section of="tasks" icon="notes" title="Note for this session">
      <Writing
        label="Note for this session"
        hideLabel
        placeholder="Saved as you type"
        value={text}
        onChange={setText}
        onBlur={save}
        maxLength={5000}
      />
    </Section>
  )
}

function Sessions({ sessions, today, onOpen }: { sessions: Session[]; today: Day; onOpen: Props['onSession'] }) {
  const [all, setAll] = useState(false)
  if (sessions.length === 0) {
    return <p className="card nothing">No sessions yet. Every one you time is kept here, with its note.</p>
  }
  const shown = all ? sessions : sessions.slice(0, FIRST_SHOWN)
  return (
    <Section of="tasks" icon="today" title="Previous sessions" note={`${spell(totalOf(sessions, 0))} in all`}>
      <ul className="card log">
        {shown.map((session) => (
          <li key={session.id}>
            <button type="button" onClick={() => onOpen(session)}>
              <span className="when">
                <strong>{dayTitle(session.day, today)}</strong>
                <span className="meta">{timesOf(session)}</span>
              </span>
              <span className="long">{spell(secondsOf(session, 0))}</span>
              {session.note && <span className="text">{session.note}</span>}
            </button>
          </li>
        ))}
      </ul>
      {shown.length < sessions.length && (
        <button type="button" className="dashed" onClick={() => setAll(true)}>
          Show all {sessions.length}
        </button>
      )}
    </Section>
  )
}

type NotesProps = { written: Written[]; today: Day; onNote: Props['onNote']; onSession: Props['onSession'] }

function Notes({ written, today, onNote, onSession }: NotesProps) {
  if (written.length === 0) return <p className="card nothing">No notes yet.</p>
  return (
    <ul className="card log notes">
      {written.map((item) => {
        const session = 'session' in item ? item.session : null
        const running = session?.ended_at === null
        return (
          <li key={session?.id ?? ('note' in item ? item.note.id : '')}>
            <button
              type="button"
              disabled={running} // it is being written on the other tab
              onClick={() => ('note' in item ? onNote(item.note) : onSession(item.session))}
            >
              <span className="text">{item.text}</span>
              <span className="meta">
                {session
                  ? `${dayTitle(session.day, today)}, ${running ? 'this session' : `session of ${spell(secondsOf(session, 0))}`}`
                  : `${dayTitle(dayOf(new Date(item.at)), today)}, ${timeOf(item.at)}`}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Runs the newest version of `work` once, when the component goes away. */
function useWhenLeaving(work: () => void) {
  const latest = useRef(work)
  useEffect(() => {
    latest.current = work
  })
  useEffect(() => () => latest.current(), [])
  return latest
}

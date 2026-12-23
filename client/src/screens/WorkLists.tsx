import { useState } from 'react'
import { By } from '../parts/By'
import { Elapsed } from '../parts/Elapsed'
import { Icon } from '../parts/Icon'
import '../parts/Log.css'
import { Section } from '../parts/Section'
import { dayOf, type Day } from '../street/days'
import type { Note, Session, Subtask } from '../street/ops'
import { secondsOf, spell, totalOf, type Written } from '../street/sessions'
import { agentName, dayTitle, startOf, timeOf } from './words'

const FIRST_SHOWN = 30

/** Which step of the task a row was for. Left out where the page says it already. */
function Step({ of, subtasks = [] }: { of: Session | Note; subtasks?: readonly Subtask[] | undefined }) {
  const step = subtasks.find(({ id }) => id === of.subtask_id)
  return (
    step && (
      <span className="step">
        <Icon name="step" size={16} />
        {step.name}
      </span>
    )
  )
}

type SessionsProps = {
  sessions: Session[]
  today: Day
  busyWith: string | undefined
  /** To say which step each was for, where they are mixed. */
  subtasks?: readonly Subtask[] | undefined
  onOpen: (session: Session) => void
}

export function Sessions({ sessions, today, busyWith, subtasks, onOpen }: SessionsProps) {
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
                <SessionRow {...{ session, today, subtasks }} onOpen={() => onOpen(session)} />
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
type RowProps = { session: Session; onOpen: () => void } & Pick<SessionsProps, 'today' | 'subtasks'>

function SessionRow({ session, today, subtasks, onOpen }: RowProps) {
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
      <Step of={session} subtasks={subtasks} />
      {session.note && <span className="text">{session.note}</span>}
    </button>
  )
}

type NotesProps = {
  written: Written[]
  today: Day
  subtasks?: readonly Subtask[]
  onNote: (note: Note) => void
  onSession: (session: Session) => void
}

export function Notes({ written, today, subtasks, onNote, onSession }: NotesProps) {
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
              <Step of={'note' in item ? item.note : item.session} subtasks={subtasks} />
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

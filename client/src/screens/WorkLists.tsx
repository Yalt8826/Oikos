import { useState, type ReactNode } from 'react'
import { useView } from '../app'
import { By } from '../parts/By'
import { Elapsed } from '../parts/Elapsed'
import { Icon } from '../parts/Icon'
import { Linked } from '../parts/Linked'
import '../parts/Log.css'
import { Section } from '../parts/Section'
import { dayOf, type Day } from '../street/days'
import { partsOf } from '../street/links'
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

type SessionRowsProps = {
  sessions: readonly Session[]
  today: Day
  /** To say which step each was for, where they are mixed. */
  subtasks?: readonly Subtask[] | undefined
  onOpen: (session: Session) => void
}

function SessionRows({ sessions, today, subtasks, onOpen }: SessionRowsProps) {
  const [all, setAll] = useState(false)
  const shown = all ? sessions : sessions.slice(0, FIRST_SHOWN)
  return (
    <>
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
    </>
  )
}

const NO_SESSIONS = <p className="card nothing">No sessions yet. Each one is kept here with its time and its note.</p>
const pastOf = (sessions: readonly Session[]) => sessions.filter(({ ended_at }) => ended_at !== null)
const inAll = (past: readonly Session[]) => (past.length > 0 ? `${spell(totalOf(past, 0))} in all` : '')

type SessionsProps = {
  busyWith: string | undefined
  /** For work that was not timed. */
  onLog: () => void
} & SessionRowsProps

const elsewhere = (busyWith: string | undefined) =>
  busyWith && <p className="elsewhere">The timer is on {busyWith}. A new session here stops it there.</p>

const logPast = (onLog: () => void) => (
  <button type="button" className="dashed" onClick={onLog}>
    Log a past session
  </button>
)

export function Sessions({ busyWith, onLog, ...rows }: SessionsProps) {
  return (
    <>
      {elsewhere(busyWith)}
      {logPast(onLog)}
      {rows.sessions.length === 0 ? (
        NO_SESSIONS
      ) : (
        <Section of="tasks" icon="today" title="Previous sessions" note={inAll(pastOf(rows.sessions))}>
          <SessionRows {...rows} />
        </Section>
      )}
    </>
  )
}

type SessionsColumnProps = SessionsProps & {
  onNew: () => void
  /** The timer, if it runs on this. It takes the place of the button. */
  timer: ReactNode
}

/** The same on a PC, with the timer or the button for a new session above them. */
export function SessionsColumn({ busyWith, onNew, onLog, timer, ...rows }: SessionsColumnProps) {
  const past = pastOf(rows.sessions)
  return (
    <Section of="tasks" icon="today" title="Sessions" note={inAll(past)}>
      {elsewhere(busyWith)}
      {timer || (
        <button type="button" className="dashed" onClick={onNew}>
          New session
        </button>
      )}
      {logPast(onLog)}
      {past.length > 0 ? <SessionRows {...rows} sessions={past} /> : !timer && NO_SESSIONS}
    </Section>
  )
}

/** The running one is the first row, and leads to its page. */
type RowProps = { session: Session; onOpen: () => void } & Pick<SessionRowsProps, 'today' | 'subtasks'>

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
  written: readonly Written[]
  today: Day
  subtasks?: readonly Subtask[]
  onNote: (note: Note) => void
  onSession: (session: Session) => void
}

export function Notes({ written, today, subtasks, onNote, onSession }: NotesProps) {
  const { day_ends } = useView().street
  if (written.length === 0) return <p className="card nothing">No notes yet. Those written in a session show up here too.</p>
  return (
    <ul className="card log notes">
      {written.map((item) => {
        const session = 'session' in item ? item.session : null
        const running = session?.ended_at === null
        // A link can't be tapped inside a button, so such a note stands above its own.
        const links = partsOf(item.text).some(({ href }) => href)
        return (
          <li key={session?.id ?? ('note' in item ? item.note.id : '')}>
            {links && <Linked text={item.text} />}
            <button
              type="button"
              onClick={() => ('note' in item ? onNote(item.note) : onSession(item.session))}
            >
              {!links && <span className="text">{item.text}</span>}
              <Step of={'note' in item ? item.note : item.session} subtasks={subtasks} />
              <span className="meta">
                <By
                  name={'note' in item ? agentName(item.note.actor) : ''}
                  after={
                    session
                      ? `${startOf(session, today)}. ${running ? 'This session' : `Session of ${spell(secondsOf(session, 0))}`}`
                      : `${dayTitle(dayOf(new Date(item.at), day_ends), today)}, ${timeOf(item.at)}`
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

/** The same on a PC. What is being written in the running session stands beside it already. */
export function NotesColumn({ written, onNew, ...rest }: NotesProps & { onNew: () => void }) {
  const past = written.filter((item) => 'note' in item || item.session.ended_at !== null)
  return (
    <Section of="tasks" icon="notes" title="Notes" note={past.length > 0 ? String(past.length) : ''}>
      <button type="button" className="dashed" onClick={onNew}>
        New note
      </button>
      <Notes {...rest} written={past} />
    </Section>
  )
}

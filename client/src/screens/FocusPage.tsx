import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useNow } from '../parts/Elapsed'
import { Icon } from '../parts/Icon'
import { Focus } from '../rounds'
import type { Task } from '../street/ops'
import { isHome, roundOf, standsAt, type Pomodoro } from '../street/pomodoro'
import { digits, runningSession, secondsOf, spell, totalOf } from '../street/sessions'
import type { View } from '../street/store'
import { stopTimer, turnTimer } from '../timer'
import { Voyage } from '../voyage/Voyage'
import { SessionNote } from './SessionPage'
import { leftOf, roundLine, roundNote, timeOf } from './words'
import './FocusPage.css'

type Props = {
  view: View
  task: Task
  /** The rounds, also once they are home. Null for a session without any. */
  pomodoro: Pomodoro | null
  /** Away from here, while the timer runs on. */
  onBack: () => void
  /** The session, or all of the rounds, are over. */
  onOver: () => void
}

/**
 * What there is to see while working: the voyage over the whole screen, and the time. The only page that is
 * wider than it is high, on the phone too.
 */
export function FocusPage({ view: { street }, task, pomodoro, onBack, onOver }: Props) {
  const now = useNow(true)
  const [bright, setBright] = useState(false)
  /** A tap on the picture leaves only the time. */
  const [quiet, setQuiet] = useState(false)
  const leg = pomodoro && standsAt(pomodoro, now)
  const session = leg ? roundOf(street, leg) : runningSession(street)
  const home = leg !== null && isHome(leg)
  const step = street.subtasks.find(({ id }) => id === session?.subtask_id)
  const rounds = street.sessions.filter(({ id }) => pomodoro?.ids.includes(id))

  useEffect(() => {
    void Focus.stage({ on: true })
    return () => void Focus.stage({ on: false })
  }, [])
  const leave = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onBack()
  })
  useEffect(() => {
    window.addEventListener('keydown', leave)
    return () => window.removeEventListener('keydown', leave)
  }, [])

  return (
    <main className="focus-page of-tasks" data-bright={bright} data-quiet={quiet}>
      <div className="picture-of-it" onClick={() => setQuiet(!quiet)}>
        <Voyage pomodoro={leg} onDaylight={setBright} />
      </div>
      <div className="over">
        <h1>{step?.name ?? task.subject}</h1>
        <strong role="timer">
          {home ? 'Home' : leg ? digits(leftOf(leg, now)) : session && digits(secondsOf(session, now))}
        </strong>
        {leg && <Route leg={leg} now={now} />}
        <p>
          {home
            ? `${rounds.length === 1 ? '1 round' : `${rounds.length} rounds`}, ${spell(totalOf(rounds, now))} of work`
            : leg
              ? roundLine(leg)
              : session && `Started ${timeOf(session.started_at)}`}
        </p>
      </div>
      <button type="button" className="leave" aria-label={home ? 'Back to the sessions' : 'Back, the timer runs on'} onClick={onBack}>
        <Icon name="back" size={26} />
      </button>
      <div className="keys">
        {session && <NoteKey key={session.id} {...{ session, home }} about={task.subject} label={leg ? roundNote(leg.round) : undefined} />}
        {leg && !home && (leg.resting || leg.round < leg.rounds) && (
          <button type="button" className="second" onClick={turnTimer}>
            {leg.resting ? 'Go on' : 'Break now'}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (!home) stopTimer()
            onOver()
          }}
        >
          {home ? 'Done' : leg?.resting ? 'Stop' : 'Stop and save'}
        </button>
      </div>
    </main>
  )
}

/** A line for each round, and a square where it lands. */
function Route({ leg, now }: { leg: Pomodoro; now: number }) {
  const gone = leg.resting ? 1 : Math.min(1, (now - Date.parse(leg.since)) / (leg.focus * 60_000))
  return (
    <div className="route" aria-hidden="true">
      {Array.from({ length: leg.rounds }, (_, n) => {
        const share = n + 1 < leg.round ? 1 : n + 1 === leg.round ? gone : 0
        return (
          <span key={n} data-there={share === 1}>
            <i style={{ width: `${(share * 100).toFixed(1)}%` }} />
          </span>
        )
      })}
    </div>
  )
}

type NoteKeyProps = Pick<Parameters<typeof SessionNote>[0], 'session' | 'about' | 'label'>

/** The note of this round, at the top of the screen, where no keyboard covers it. */
function NoteKey({ session, about, label }: NoteKeyProps) {
  const [open, setOpen] = useState(false)
  const panel = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!open) return
    panel.current?.showModal()
    panel.current?.querySelector('textarea')?.focus()
  }, [open])
  return (
    <>
      <button type="button" className="second" onClick={() => setOpen(true)}>
        {session.note ? 'Edit note' : 'Write a note'}
      </button>
      {open && (
        <dialog ref={panel} className="round-note" onClose={() => setOpen(false)}>
          <SessionNote {...{ session, about, label }} />
          <button type="button" className="outlined" onClick={() => panel.current?.close()}>
            Close
          </button>
        </dialog>
      )}
    </>
  )
}

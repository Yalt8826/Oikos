import { useEffect, useRef, useState } from 'react'
import { store } from '../app'
import { useNow } from '../parts/Elapsed'
import { SheetActions, Writing } from '../parts/Form'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { SubtaskPicker } from '../parts/SubtaskPicker'
import type { Day } from '../street/days'
import { waiting } from '../street/marks'
import type { Session, Task } from '../street/ops'
import { digits, onDay, secondsOf, sessionsOf, spell, totalOf } from '../street/sessions'
import type { View } from '../street/store'
import { subtasksOf } from '../street/subtasks'
import { stopTimer } from '../timer'
import { lostLine, timeOf } from './words'
import './SessionPage.css'

type Props = {
  view: View
  task: Task
  /** The one that runs now. */
  session: Session
  today: Day
  onBack: () => void
  onDiscard: () => void
}

const NOTE = 'Note for this session'

export function SessionPage({ view, task, session, today, onBack, onDiscard }: Props) {
  const { street, lostSince, queue } = view
  return (
    <main className="screen session-page of-tasks">
      <Header
        of="tasks"
        title={task.subject}
        onBack={onBack}
        backTo="the sessions"
        action={
          <button type="button" className="edit" onClick={onDiscard}>
            Discard
          </button>
        }
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />
      <Clock session={session} ofToday={onDay(sessionsOf(street, task.id), today)} />
      <div className="for">
        <StepOf street={street} task={task} session={session} />
      </div>
      <Section of="tasks" icon="notes" title={NOTE}>
        <SessionNote session={session} about={task.subject} hideLabel />
      </Section>
      <button
        type="button"
        className="stop"
        onClick={() => {
          stopTimer(session, task.subject)
          onBack()
        }}
      >
        Stop and save
      </button>
    </main>
  )
}

type TimerProps = Pick<Props, 'task' | 'session' | 'today' | 'onDiscard'> & Pick<View, 'street'> & {
  /** On the page of a step, which says already what the session is for. */
  onStep?: boolean
}

/** The running session on a PC, above the ones before it. */
export function TimerBox({ street, task, session, today, onDiscard, onStep = false }: TimerProps) {
  return (
    <form
      className="timer-box"
      onSubmit={(event) => {
        event.preventDefault()
        stopTimer(session, task.subject)
      }}
    >
      <Clock session={session} ofToday={onDay(sessionsOf(street, task.id), today)} />
      {!onStep && <StepOf street={street} task={task} session={session} />}
      <SessionNote session={session} about={task.subject} />
      <SheetActions
        quiet={
          <button type="button" onClick={onDiscard}>
            Discard
          </button>
        }
        main={<button type="submit">Stop and save</button>}
      />
    </form>
  )
}

function StepOf({ street, task, session }: Pick<TimerProps, 'street' | 'task' | 'session'>) {
  return (
    <SubtaskPicker
      subtasks={subtasksOf(street, task.id)}
      chosen={session.subtask_id}
      onChoose={(subtask_id) =>
        void store.change({ do: 'edit-session', id: session.id, change: { subtask_id } }, task.subject)
      }
    />
  )
}

function Clock({ session, ofToday }: { session: Session; ofToday: readonly Session[] }) {
  const now = useNow(true)
  return (
    <div className="clock">
      <strong role="timer">{digits(secondsOf(session, now))}</strong>
      <p>
        Started {timeOf(session.started_at)}
        {ofToday.length > 1 && `, ${spell(totalOf(ofToday, now))} today`}
      </p>
    </div>
  )
}

/** Saves itself: a second after the last letter, and when the page is left. */
function SessionNote({ session, about, hideLabel = false }: { session: Session; about: string; hideLabel?: boolean }) {
  const [text, setText] = useState(session.note)
  const save = () => {
    const note = text.trim()
    if (note !== session.note) void store.change({ do: 'edit-session', id: session.id, change: { note } }, about)
  }
  const latest = useRef(save)
  useEffect(() => {
    latest.current = save
  })
  useEffect(() => {
    const timer = window.setTimeout(() => latest.current(), 1000)
    return () => window.clearTimeout(timer)
  }, [text])
  useEffect(() => () => latest.current(), [])
  return (
    <Writing
      label={NOTE}
      hideLabel={hideLabel}
      placeholder="Saved as you type"
      value={text}
      onChange={setText}
      onBlur={save}
      maxLength={5000}
    />
  )
}

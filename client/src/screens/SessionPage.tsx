import { useEffect, useRef, useState } from 'react'
import { store } from '../app'
import { useNow } from '../parts/Elapsed'
import { Writing } from '../parts/Form'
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
        <SubtaskPicker
          subtasks={subtasksOf(street, task.id)}
          chosen={session.subtask_id}
          onChoose={(subtask_id) =>
            void store.change({ do: 'edit-session', id: session.id, change: { subtask_id } }, task.subject)
          }
        />
      </div>
      <SessionNote session={session} about={task.subject} />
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
function SessionNote({ session, about }: { session: Session; about: string }) {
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

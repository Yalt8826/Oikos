import { useEffect, useRef, useState } from 'react'
import { store } from '../app'
import { digitsOf, useNow } from '../parts/Elapsed'
import { SheetActions, Writing } from '../parts/Form'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { SubtaskPicker } from '../parts/SubtaskPicker'
import type { Day } from '../street/days'
import { waiting } from '../street/marks'
import type { Session, Task } from '../street/ops'
import { standsAt, type Work } from '../street/pomodoro'
import { onDay, sessionsOf, spell, totalOf } from '../street/sessions'
import type { View } from '../street/store'
import { subtasksOf } from '../street/subtasks'
import { stopTimer } from '../timer'
import { lostLine, noteOf, roundLine, timeOf } from './words'
import './SessionPage.css'

type Props = {
  view: View
  task: Task
  /** What runs on it now, or rests. */
  work: Work
  today: Day
  onBack: () => void
  onDiscard: () => void
  /** To the voyage. */
  onShow: () => void
}

export function SessionPage({ view, task, work, today, onBack, onDiscard, onShow }: Props) {
  const { street, lostSince, queue } = view
  const { session } = work
  return (
    <main className="screen session-page of-tasks">
      <Header
        of="tasks"
        title={task.subject}
        onBack={onBack}
        backTo="the sessions"
        action={
          // The round before a break is saved already, and can be deleted from the list.
          session.ended_at === null && (
            <button type="button" className="edit" onClick={onDiscard}>
              Discard
            </button>
          )
        }
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />
      <Clock work={work} ofToday={onDay(sessionsOf(street, task.id), today)} />
      <button type="button" className="outlined to-sea" onClick={onShow}>
        {TO_SEA}
      </button>
      <div className="for">
        <StepOf street={street} task={task} session={session} />
      </div>
      <Section of="tasks" icon="notes" title={noteOf(work)}>
        <SessionNote session={session} about={task.subject} label={noteOf(work)} hideLabel />
      </Section>
      <button
        type="button"
        className="stop"
        onClick={() => {
          stopTimer()
          onBack()
        }}
      >
        {stopWords(work)}
      </button>
    </main>
  )
}

const TO_SEA = 'Back to the ships'
const stopWords = ({ pomodoro }: Work) => (pomodoro?.resting ? 'Stop' : 'Stop and save')

type TimerProps = Pick<Props, 'task' | 'work' | 'today' | 'onDiscard' | 'onShow'> & Pick<View, 'street'> & {
  /** On the page of a step, which says already what the session is for. */
  onStep?: boolean
}

/** The running session on a PC, above the ones before it. */
export function TimerBox({ street, task, work, today, onDiscard, onShow, onStep = false }: TimerProps) {
  const { session } = work
  return (
    <form
      className="timer-box"
      onSubmit={(event) => {
        event.preventDefault()
        stopTimer()
      }}
    >
      <Clock work={work} ofToday={onDay(sessionsOf(street, task.id), today)} />
      <button type="button" className="outlined to-sea" onClick={onShow}>
        {TO_SEA}
      </button>
      {!onStep && <StepOf street={street} task={task} session={session} />}
      <SessionNote session={session} about={task.subject} label={noteOf(work)} />
      <SheetActions
        quiet={
          session.ended_at === null && (
            <button type="button" onClick={onDiscard}>
              Discard
            </button>
          )
        }
        main={<button type="submit">{stopWords(work)}</button>}
      />
    </form>
  )
}

function StepOf({ street, task, session }: Pick<TimerProps, 'street' | 'task'> & { session: Session }) {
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

function Clock({ work, ofToday }: { work: Work; ofToday: readonly Session[] }) {
  const now = useNow(true)
  const { session, pomodoro } = work
  return (
    <div className="clock">
      <strong role="timer">{digitsOf(work, now)}</strong>
      <p>
        {pomodoro ? roundLine(standsAt(pomodoro, now)) : `Started ${timeOf(session.started_at)}`}
        {ofToday.length > 1 && `, ${spell(totalOf(ofToday, now))} today`}
      </p>
    </div>
  )
}

type NoteProps = {
  session: Session
  about: string
  /** Which session it is for, when that is one of several rounds. */
  label?: string | undefined
  hideLabel?: boolean
}

/** Saves itself: a second after the last letter, and when the page is left. */
export function SessionNote({ session, about, label = 'Note for this session', hideLabel = false }: NoteProps) {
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
      label={label}
      hideLabel={hideLabel}
      placeholder="Saved as you type"
      value={text}
      onChange={setText}
      onBlur={save}
      maxLength={5000}
    />
  )
}

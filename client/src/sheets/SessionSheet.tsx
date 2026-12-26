import { useState } from 'react'
import { store, useMinutes } from '../app'
import { Field, SheetActions, Writing } from '../parts/Form'
import { SubtaskPicker } from '../parts/SubtaskPicker'
import { timeOf } from '../screens/words'
import { hoursOf } from '../street/calendar'
import { dateName, dateOf, dayOf, momentOf, weekdayName, type Day } from '../street/days'
import type { Session, SessionChange, Street, Task } from '../street/ops'
import { alsoThen, runningSession, secondsOf, spell, stamp } from '../street/sessions'
import { subtasksOf } from '../street/subtasks'

type Props = {
  street: Street
  task: Task
  /** Nothing: work that was not timed. */
  session?: Session | undefined
  /** For a new one: the step whose page it was opened from. */
  subtask?: string | undefined
  today: Day
  onClose: () => void
  onDelete: (session: Session) => void
}

type Typed = { day: Day; from: string; to: string }

/** An hour that has just ended, or that ended where the running timer began: that one was started too late. */
function usual(street: Street): Typed {
  const running = runningSession(street)
  const end = new Date(running?.started_at ?? Date.now())
  if (!running) end.setMinutes(Math.floor(end.getMinutes() / 5) * 5)
  const began = new Date(end.getTime() - 60 * 60_000)
  return { day: dayOf(began, street.day_ends), from: timeOf(began), to: timeOf(end) }
}

/** Work that was not timed, a timer that was left running, or a note that needs another word. */
export function SessionSheet({ street, task, session, subtask: openedFrom, today, onClose, onDelete }: Props) {
  const now = useMinutes()
  const [was] = useState<Typed>(() =>
    session
      ? { day: session.day, from: timeOf(session.started_at), to: timeOf(session.ended_at ?? new Date(now)) }
      : usual(street),
  )
  const [typed, setTyped] = useState(was)
  const [subtask, setSubtask] = useState(session?.subtask_id ?? openedFrom ?? null)
  const [note, setNote] = useState(session?.note ?? '')
  const { day, from, to } = typed

  const isWhole = day !== '' && from !== '' && to !== ''
  const sameStart = day === was.day && from === was.from ? session : undefined
  // Untouched it keeps its own times: they have seconds, and it may have run for more than a day.
  const kept = to === was.to ? sameStart : undefined
  const times = kept ?? (isWhole && from !== to ? timesOf(typed, sameStart, street) : null)
  const isAhead = !kept && times?.ended_at ? Date.parse(times.ended_at) > now : false
  const ready = times !== null && !isAhead

  const save = () => {
    if (!times) return
    const { day, started_at, ended_at } = times
    const values = { day, started_at, ended_at, subtask_id: subtask, note: note.trim() }
    if (session) {
      const names = (Object.keys(values) as (keyof typeof values)[]).filter((name) => values[name] !== (session[name] ?? null))
      const change = Object.fromEntries(names.map((name) => [name, values[name]])) as SessionChange
      if (names.length > 0) void store.change({ do: 'edit-session', id: session.id, change }, task.subject)
    } else {
      const id = crypto.randomUUID()
      void store.change({ do: 'add-session', session: { id, task_id: task.id, ...values } }, task.subject)
    }
    onClose()
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) save()
      }}
    >
      <h2>{session ? 'Edit session' : 'Past session'}</h2>
      {!session && <p className="hint">{task.subject}</p>}
      <Field label="Day" type="date" value={day} max={today} onChange={(day) => setTyped({ ...typed, day })} required />
      <div className="two-fields">
        <Field label="From" type="time" value={from} onChange={(from) => setTyped({ ...typed, from })} required />
        <Field label="To" type="time" value={to} onChange={(to) => setTyped({ ...typed, to })} required />
      </div>
      {times ? (
        <p className="hint">{isAhead ? 'That is still to come.' : lengthOf(times, day, now)}</p>
      ) : (
        isWhole && <p className="hint">It cannot end when it starts.</p>
      )}
      {times && !kept && !isAhead && <Twice street={street} times={times} id={session?.id} />}
      <SubtaskPicker subtasks={subtasksOf(street, task.id)} chosen={subtask} onChoose={setSubtask} />
      <Writing label="Note" value={note} onChange={setNote} maxLength={5000} />
      <SheetActions
        quiet={
          <button type="button" onClick={() => (session ? onDelete(session) : onClose())}>
            {session ? 'Delete' : 'Close'}
          </button>
        }
        main={
          <button type="submit" disabled={!ready}>
            {session ? 'Save' : 'Log session'}
          </button>
        }
      />
    </form>
  )
}

type Times = Pick<Session, 'day' | 'started_at' | 'ended_at'>

/** A start that was not changed keeps its seconds. */
function timesOf({ day, from, to }: Typed, sameStart: Session | undefined, { day_ends }: Street): Times {
  const began = sameStart ? new Date(sameStart.started_at) : momentOf(day, from, day_ends)
  const hours = hoursOf({ starts_at: from, ends_at: to })
  const minutes = hours ? hours.to - hours.from : 0
  const ended = new Date(began).setSeconds(0) + minutes * 60_000
  return {
    day: sameStart ? sameStart.day : dayOf(began, day_ends),
    started_at: stamp(began),
    ended_at: stamp(new Date(ended)),
  }
}

/** '45 min', '45 min, late that night', '2 h, until Thursday 24 December' */
function lengthOf(times: Times, day: Day, now: number): string {
  const long = spell(secondsOf(times, now))
  if (dateOf(new Date(times.started_at)) !== day) return `${long}, late that night`
  const last = dateOf(new Date(times.ended_at ?? now))
  return last === day ? long : `${long}, until ${weekdayName(last)} ${dateName(last)}`
}

/** It can be saved all the same: only you know which of the two is right. */
function Twice({ street, times, id }: { street: Street; times: Times; id: string | undefined }) {
  const other = alsoThen(street, times, id)
  if (!other) return null
  const on = street.tasks.find((task) => task.id === other.task_id)?.subject
  return (
    <p className="hint">
      {other.ended_at
        ? `From ${timeOf(other.started_at)} to ${timeOf(other.ended_at)} you already worked on ${on}. That would count twice.`
        : `Since ${timeOf(other.started_at)} the timer runs on ${on}. That would count twice.`}
    </p>
  )
}

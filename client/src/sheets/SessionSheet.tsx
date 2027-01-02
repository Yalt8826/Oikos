import { useState } from 'react'
import { store, useMinutes } from '../app'
import { Field, SheetActions, Writing } from '../parts/Form'
import { SubtaskPicker } from '../parts/SubtaskPicker'
import { timeOf } from '../screens/words'
import { hoursOf } from '../street/calendar'
import { addDays, dateName, dateOf, dayOf, daysBetween, momentOf, weekdayName, type Day } from '../street/days'
import type { Session, SessionChange, Street, Task } from '../street/ops'
import { alsoThen, runningSession, secondsOf, spell, stamp, totalOf, type Whole } from '../street/sessions'
import { subtasksOf } from '../street/subtasks'

type Props = {
  street: Street
  task: Task
  /** Nothing: work that was not timed. */
  session?: Whole | undefined
  /** For a new one: the step whose page it was opened from. */
  subtask?: string | undefined
  today: Day
  onClose: () => void
  onDelete: (session: Whole) => void
}

/** Of: the round that had these hours. Nothing for work that was not timed. */
type Hours = { from: string; to: string; of?: Session }
/** The day is that of the first round. The others can be on the next one, and move along. */
type Typed = { day: Day; hours: readonly Hours[] }

/** An hour that has just ended, or that ended where the running timer began: that one was started too late. */
function usual(street: Street): Typed {
  const running = runningSession(street)
  const end = new Date(running?.started_at ?? Date.now())
  if (!running) end.setMinutes(Math.floor(end.getMinutes() / 5) * 5)
  const began = new Date(end.getTime() - 60 * 60_000)
  return { day: dayOf(began, street.day_ends), hours: [{ from: timeOf(began), to: timeOf(end) }] }
}

/** Work that was not timed, a timer that was left running, or a note that needs another word. With rounds, the hours of each. */
export function SessionSheet({ street, task, session, subtask: openedFrom, today, onClose, onDelete }: Props) {
  const now = useMinutes()
  const [was] = useState<Typed>(() =>
    session
      ? {
          day: session.day,
          hours: session.rounds.map((of) => ({ of, from: timeOf(of.started_at), to: timeOf(of.ended_at ?? new Date(now)) })),
        }
      : usual(street),
  )
  const [typed, setTyped] = useState(was)
  const [subtask, setSubtask] = useState(session?.subtask_id ?? openedFrom ?? null)
  const [note, setNote] = useState(session?.note ?? '')
  const { day, hours } = typed
  const inRounds = was.hours.length > 1

  const isWhole = day !== '' && hours.every(({ from, to }) => from !== '' && to !== '')
  const rounds = hours.map(({ from, to, of }) => {
    const on = of && day !== '' ? addDays(of.day, daysBetween(was.day, day)) : day
    const sameStart = of && on === of.day && from === timeOf(of.started_at) ? of : undefined
    // Untouched it keeps its own times: they have seconds, and it may have run for more than a day.
    const kept = was.hours.some((before) => before.of === of && before.to === to) ? sameStart : undefined
    const times: Times | null = kept ?? (isWhole && from !== to ? timesOf({ day: on, from, to }, sameStart, street) : null)
    return { times, kept, isAhead: !kept && times?.ended_at ? Date.parse(times.ended_at) > now : false }
  })
  const all = rounds.flatMap(({ times }) => times ?? [])
  const isAhead = rounds.some((round) => round.isAhead)
  /** The first one that begins while the one before it goes on. The same minute is fine. */
  const early = all.findIndex(({ started_at }, n) => started_at.slice(0, 16) < (all[n - 1]?.ended_at ?? '').slice(0, 16))
  const ready = all.length === rounds.length && !isAhead && early < 0
  const changed = rounds.flatMap(({ times, kept }) => (times && !kept ? [times] : []))

  const save = () => {
    const words = { subtask_id: subtask, note: note.trim() }
    if (session) {
      // The hours that are left go to its rounds in turn, the one with the note first. What is over then is deleted.
      const rows = [...session.rounds].sort((a, b) => Number(a.id !== session.id) - Number(b.id !== session.id))
      rows.forEach((row, n) => {
        const times = all[n]
        if (!times) return void store.change({ do: 'delete-session', id: row.id }, task.subject)
        const { day, started_at, ended_at } = times
        const values = { day, started_at, ended_at, ...(n === 0 ? words : {}) }
        const names = (Object.keys(values) as (keyof typeof values)[]).filter((name) => values[name] !== (row[name] ?? null))
        const change = Object.fromEntries(names.map((name) => [name, values[name]])) as SessionChange
        if (names.length > 0) void store.change({ do: 'edit-session', id: row.id, change }, task.subject)
      })
    } else if (all[0]) {
      const { day, started_at, ended_at } = all[0]
      const id = crypto.randomUUID()
      void store.change({ do: 'add-session', session: { id, task_id: task.id, day, started_at, ended_at, ...words } }, task.subject)
    }
    onClose()
  }
  const setHours = (n: number, change: Partial<Hours>) =>
    setTyped({ ...typed, hours: hours.map((one, at) => (at === n ? { ...one, ...change } : one)) })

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
      {inRounds ? (
        <ol className="field rounds" aria-label="Rounds">
          {hours.map(({ from, to, of }, n) => (
            <li key={of?.id}>
              <span>Round {n + 1}</span>
              <input
                {...{ type: 'time', required: true, value: from, 'aria-label': `Round ${n + 1}, from` }}
                onChange={({ target }) => setHours(n, { from: target.value })}
              />
              <input
                {...{ type: 'time', required: true, value: to, 'aria-label': `Round ${n + 1}, to` }}
                onChange={({ target }) => setHours(n, { to: target.value })}
              />
              <button
                type="button"
                aria-label={`Leave out round ${n + 1}`}
                disabled={hours.length === 1}
                onClick={() => setTyped({ ...typed, hours: hours.filter((_, at) => at !== n) })}
              >
                ×
              </button>
            </li>
          ))}
        </ol>
      ) : (
        hours.map(({ from, to }, n) => (
          <div key={n} className="two-fields">
            <Field label="From" type="time" value={from} onChange={(from) => setHours(n, { from })} required />
            <Field label="To" type="time" value={to} onChange={(to) => setHours(n, { to })} required />
          </div>
        ))
      )}
      {all.length === rounds.length && all[0] ? (
        <p className="hint">
          {isAhead
            ? 'That is still to come.'
            : early > 0
              ? `Round ${early + 1} begins before round ${early} is over.`
              : inRounds
                ? `${spell(totalOf(all, now))} in ${all.length === 1 ? '1 round' : `${all.length} rounds`}`
                : lengthOf(all[0], day, now)}
        </p>
      ) : (
        isWhole && <p className="hint">It cannot end when it starts.</p>
      )}
      {ready && <Twice street={street} changed={changed} id={session?.id} />}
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
function timesOf({ day, from, to }: { day: Day; from: string; to: string }, sameStart: Session | undefined, { day_ends }: Street): Times {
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
function Twice({ street, changed, id }: { street: Street; changed: readonly Times[]; id: string | undefined }) {
  const other = changed.map((times) => alsoThen(street, times, id)).find((found) => found)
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

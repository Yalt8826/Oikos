import { useState } from 'react'
import { store } from '../app'
import { Field, SheetActions, Writing } from '../parts/Form'
import { startOf, timeOf } from '../screens/words'
import type { Day } from '../street/days'
import type { Session, SessionChange } from '../street/ops'
import { secondsOf, stamp } from '../street/sessions'

type Props = { session: Session; about: string; today: Day; onClose: () => void; onDelete: () => void }

const DAY_OF_MINUTES = 24 * 60

/** For a timer that was left running, and for a note that needs another word. */
export function SessionSheet({ session, about, today, onClose, onDelete }: Props) {
  const was = String(Math.round(secondsOf(session, 0) / 60))
  const [minutes, setMinutes] = useState(was)
  const [note, setNote] = useState(session.note)
  const ready = /^\d+$/.test(minutes) && Number(minutes) <= DAY_OF_MINUTES

  const save = () => {
    const change: SessionChange = {}
    if (minutes !== was) {
      change.ended_at = stamp(new Date(Date.parse(session.started_at) + Number(minutes) * 60_000))
    }
    if (note.trim() !== session.note) change.note = note.trim()
    if (Object.keys(change).length) void store.change({ do: 'edit-session', id: session.id, change }, about)
    onClose()
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) save()
      }}
    >
      <h2>Edit session</h2>
      <p className="hint">
        {startOf(session, today)}
        {session.ended_at && `. Ended ${timeOf(session.ended_at)}`}
      </p>
      <Field
        label="Minutes"
        value={minutes}
        onChange={(value) => setMinutes(value.replace(/\D/g, ''))}
        inputMode="numeric"
        maxLength={4}
        autoComplete="off"
      />
      {!ready && minutes !== '' && <p className="hint">A session can be up to 24 hours, 1440 minutes.</p>}
      <Writing label="Note" value={note} onChange={setNote} maxLength={5000} />
      <SheetActions
        quiet={
          <button type="button" onClick={onDelete}>
            Delete
          </button>
        }
        main={
          <button type="submit" disabled={!ready}>
            Save
          </button>
        }
      />
    </form>
  )
}

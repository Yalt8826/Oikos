import { useState } from 'react'
import { store } from '../app'
import { Field, Select, SheetActions, Writing } from '../parts/Form'
import { Reminds } from '../parts/Reminds'
import { WhatKind, type AsKind } from '../parts/WhatKind'
import { capital } from '../screens/words'
import { firstBirthday, turns } from '../street/birthdays'
import { dateName, dateOf, isDay, weekdayName, wholeMonth, type Day } from '../street/days'
import type { CalendarEvent, EventChange, Op } from '../street/ops'
import { nextOn } from '../street/series'

type Props = {
  today: Day
  /** Nothing: a new one. */
  event?: CalendarEvent | undefined
  /** For a new one: what was already written, and the day it was asked for. */
  title?: string | undefined
  day?: Day | undefined
  /** In the calendar, where a new one may turn out to be something else. */
  onKind?: AsKind | undefined
  /** With the next time it comes round. */
  onAdded: (day: Day) => void
  onClose: () => void
  onDelete: (op: Op, what: string) => void
}

const THAT_MORNING = 0
const MONTHS = Array.from({ length: 12 }, (_, n) => String(n + 1).padStart(2, '0')).map((value) => ({
  value,
  label: wholeMonth(`2024-${value}-01`),
}))
const digits = (text: string) => text.replace(/\D/g, '')

/** The year of birth can stay empty. A picker for dates would ask for it, and be turned back through decades. */
export function BirthdaySheet({ today, event, title = '', day: asked = today, onKind, onAdded, onClose, onDelete }: Props) {
  const first = event?.day ?? asked
  const [name, setName] = useState(event?.title ?? title)
  const [date, setDate] = useState(String(Number(first.slice(8))))
  const [month, setMonth] = useState(first.slice(5, 7))
  const [year, setYear] = useState(String(event?.born ?? ''))
  const [remind, setRemind] = useState(event ? (event.remind ?? null) : THAT_MORNING)
  const [notes, setNotes] = useState(event?.notes ?? '')

  const now = dateOf(new Date())
  const born = year === '' ? null : Number(year)
  const day = firstBirthday(date, month, born)
  const whole = born === null || (born >= 1800 && day <= now)
  const values = {
    ...{ title: name.trim(), day, last_day: day, starts_at: null, ends_at: null, repeat_days: 'year', until: null },
    ...{ place: event?.place ?? '', label: event?.label ?? '', remind, born, notes: notes.trim() },
  }
  const made: CalendarEvent = { id: '', kind: 'birthday', actor: '', skip: event?.skip ?? null, ...values }
  const next = isDay(day) && whole ? nextOn(made, now) : undefined

  const save = () => {
    if (!event) {
      void store.change({ do: 'add-event', event: { id: crypto.randomUUID(), kind: 'birthday', ...values } }, values.title)
      onAdded(next ?? day)
      return onClose()
    }
    const was = { ...event, born: event.born ?? null, notes: event.notes ?? '', remind: event.remind ?? null }
    const names = (Object.keys(values) as (keyof typeof values)[]).filter((name) => values[name] !== was[name])
    const change = Object.fromEntries(names.map((name) => [name, values[name]])) as EventChange
    if (names.length > 0) void store.change({ do: 'edit-event', id: event.id, change }, values.title)
    onClose()
  }

  return (
    <form
      onSubmit={(submitted) => {
        submitted.preventDefault()
        if (values.title !== '' && next) save()
      }}
    >
      <h2>{event ? 'Edit birthday' : 'New birthday'}</h2>
      {onKind && <WhatKind chosen="birthday" onChoose={(kind) => onKind(kind, values.title, asked)} />}
      <Field
        label="Whose is it?"
        value={name}
        onChange={setName}
        maxLength={200}
        autoComplete="off"
        enterKeyHint="done"
        data-autofocus={event ? undefined : true}
      />
      <div className="two-fields born">
        <Field label="Day" inputMode="numeric" autoComplete="off" maxLength={2} value={date} onChange={(text) => setDate(digits(text))} />
        <Select label="Month" value={month} options={MONTHS} onChange={setMonth} />
        <Field
          label="Year"
          placeholder="If known"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={year}
          onChange={(text) => setYear(digits(text))}
        />
      </div>
      <p className="hint">{next ? comesRound(made, next, now) : whatIsWrong(day, year)}</p>
      <Reminds event={made} onChange={setRemind} />
      <Writing label="Notes and links" value={notes} onChange={setNotes} maxLength={5000} />
      <SheetActions
        quiet={
          event ? (
            <button type="button" onClick={() => onDelete({ do: 'delete-event', id: event.id }, event.title)}>
              Delete
            </button>
          ) : (
            <button type="button" onClick={onClose}>
              Close
            </button>
          )
        }
        main={
          <button type="submit" disabled={values.title === '' || !next}>
            {event ? 'Save' : 'Add birthday'}
          </button>
        }
      />
    </form>
  )
}

/** 'Turns 28 on Sunday, 14 March.', 'Next on Sunday, 14 March.', and for 29 February when it is otherwise */
function comesRound(event: CalendarEvent, next: Day, now: Day): string {
  const when = next === now ? 'today' : `on ${weekdayName(next)}, ${dateName(next)}`
  const line = `${capital(turns(event, next)) || 'Next'} ${when}.`
  return event.day.endsWith('-02-29') ? `${line} In other years it is on 28 February.` : line
}

function whatIsWrong(day: Day, year: string): string {
  if (year !== '' && (year.length < 4 || Number(year) < 1800)) return 'The year needs all four digits, or none.'
  if (isDay(day)) return 'That day is still to come.'
  return 'There is no such day.'
}

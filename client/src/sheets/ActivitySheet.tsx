import { useState } from 'react'
import { store, useMinutes } from '../app'
import { CountsFor } from '../parts/CountsFor'
import { Choices, Field, SheetActions } from '../parts/Form'
import { WhatKind, type AsKind } from '../parts/WhatKind'
import { ACTIVITY_KINDS, habitFor, kindOf, lastOf, timeIn } from '../street/activities'
import { clockAt, hoursOf } from '../street/calendar'
import { addDays, dateName, dateOf, weekdayName, type Day } from '../street/days'
import type { Activity, ActivityValues, Habit } from '../street/ops'
import './EventSheet.css'

type Props = {
  today: Day
  activities: readonly Activity[]
  habits: readonly Habit[]
  /** Nothing: a new one. */
  activity?: Activity | undefined
  /** For a new one: what was already written, and the day and hour it was asked for. */
  title?: string | undefined
  day?: Day | undefined
  from?: string | undefined
  /** In the calendar, where a new one may turn out to be something else. */
  onKind?: AsKind | undefined
  /** With the day it is on. */
  onAdded: (day: Day) => void
  onClose: () => void
  onDelete: (activity: Activity) => void
}

const clockOf = (at: Date) => clockAt(at.getHours() * 60 + at.getMinutes())
const anHourAfter = (clock: string) => clockAt((hoursOf({ starts_at: clock, ends_at: clock })?.from ?? 0) + 60)

/** It has just ended, unless it is asked for on a day before: that was in the evening, most likely. */
function usual(asked: Day, today: Day, from: string | undefined) {
  const now = new Date()
  now.setMinutes(Math.floor(now.getMinutes() / 5) * 5)
  if (asked < today || (from && asked === today)) {
    const starts_at = from ?? '20:00'
    return { day: asked, starts_at, ends_at: anHourAfter(starts_at) }
  }
  const began = new Date(now.getTime() - 60 * 60_000)
  return { day: dateOf(began), starts_at: clockOf(began), ends_at: clockOf(now) }
}

export function ActivitySheet(props: Props) {
  const { today, activities, habits, activity, title: written = '', day: asked = today, onKind, onAdded, onClose, onDelete } = props
  const [first] = useState(() => usual(asked, today, props.from))
  const [kind, setKind] = useState(activity?.kind ?? kindOf(activities, written) ?? 'watched')
  const [title, setTitle] = useState(activity?.title ?? written)
  const [day, setDay] = useState(activity?.day ?? first.day)
  const [timed, setTimed] = useState(activity ? activity.starts_at !== null : true)
  const [from, setFrom] = useState(activity?.starts_at ?? first.starts_at)
  const [to, setTo] = useState(activity?.ends_at ?? first.ends_at)
  const [place, setPlace] = useState(activity?.place ?? '')
  // Until one is chosen by hand it goes by the name.
  const [chosenHabit, chooseHabit] = useState(activity?.habit_id)
  const now = new Date(useMinutes())

  const values: ActivityValues = {
    ...{ kind, title: title.trim(), day, place: place.trim() },
    habit_id: chosenHabit === undefined ? habitFor(activities, habits, title) : chosenHabit,
    starts_at: timed ? from : null,
    ends_at: timed ? to : null,
  }
  const again = activity ? [] : lastOf(activities, kind)
  const whole = day !== '' && (!timed || (from !== '' && to !== ''))
  const ahead = whole && (timed ? `${day} ${from}` > `${dateOf(now)} ${clockOf(now)}` : day > dateOf(now))
  const ready = values.title !== '' && whole && !ahead && !(timed && from === to)

  const save = () => {
    if (activity) {
      const names = (Object.keys(values) as (keyof ActivityValues)[]).filter((name) => values[name] !== activity[name])
      const change = Object.fromEntries(names.map((name) => [name, values[name]])) as Partial<ActivityValues>
      if (names.length > 0) void store.change({ do: 'edit-activity', id: activity.id, change }, values.title)
    } else {
      void store.change({ do: 'add-activity', activity: { id: crypto.randomUUID(), ...values } }, values.title)
      onAdded(day)
    }
    onClose()
  }

  return (
    <form
      onSubmit={(submitted) => {
        submitted.preventDefault()
        if (ready) save()
      }}
    >
      <h2>{activity ? 'Edit activity' : 'New activity'}</h2>
      {onKind && <WhatKind chosen="activity" onChoose={(other) => onKind(other, title.trim(), day === first.day ? asked : day, props.from)} />}
      <div className="did">
        <Choices
          label="What was it"
          hideLabel
          options={ACTIVITY_KINDS.map(({ kind: value, word: label }) => ({ value, label }))}
          chosen={(value) => value === kind}
          onChoose={setKind}
        />
      </div>
      <Field
        label={ACTIVITY_KINDS.find((one) => one.kind === kind)?.ask ?? ''}
        value={title}
        onChange={setTitle}
        maxLength={200}
        autoComplete="off"
        enterKeyHint="done"
        data-autofocus={activity ? undefined : true}
      />
      {again.length > 0 && (
        <div className="fitted again">
          <Choices
            label="The same as before"
            hideLabel
            options={again.map((one) => ({ value: one.title, label: one.title }))}
            chosen={(value) => value === title}
            onChoose={(value) => {
              setTitle(value)
              setPlace(again.find((one) => one.title === value)?.place ?? '')
            }}
          />
        </div>
      )}
      <Choices
        label="When"
        options={[
          { value: 'hours', label: 'From and to' },
          { value: 'day', label: 'Only the day' },
        ]}
        chosen={(value) => (value === 'hours') === timed}
        onChoose={(value) => {
          setTimed(value === 'hours')
          // After midnight, without an hour, it was still the evening before.
          if (!activity && asked === today && (day === first.day || day === today)) setDay(value === 'hours' ? first.day : today)
        }}
      />
      <Field label="Day" type="date" value={day} max={dateOf(now)} onChange={setDay} required />
      {timed && (
        <div className="two-fields">
          <Field label="From" type="time" value={from} onChange={setFrom} required />
          <Field label="To" type="time" value={to} onChange={setTo} required />
        </div>
      )}
      {timed && whole && <p className="hint">{lengthOf(values)}</p>}
      {ahead && <p className="hint">That is still to come. What is planned is an event.</p>}
      <Field label="Place" value={place} onChange={setPlace} maxLength={100} autoComplete="off" enterKeyHint="done" />
      <CountsFor habits={habits} chosen={values.habit_id} onChoose={chooseHabit} />
      <SheetActions
        quiet={
          activity ? (
            <button type="button" onClick={() => onDelete(activity)}>
              Delete
            </button>
          ) : (
            <button type="button" onClick={onClose}>
              Close
            </button>
          )
        }
        main={
          <button type="submit" disabled={!ready}>
            {activity ? 'Save' : 'Log activity'}
          </button>
        }
      />
    </form>
  )
}

/** '2 h 30 min', '2 h 30 min, until Thursday 24 December' */
function lengthOf({ day, starts_at, ends_at }: ActivityValues): string {
  if (starts_at === ends_at) return 'It cannot end when it starts.'
  const next = addDays(day, 1)
  const overnight = (ends_at ?? '') < (starts_at ?? '')
  return `${timeIn([{ starts_at, ends_at }])}${overnight ? `, until ${weekdayName(next)} ${dateName(next)}` : ''}`
}

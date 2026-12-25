import { useState } from 'react'
import { store } from '../app'
import { Choices, Field, SheetActions } from '../parts/Form'
import { Reminds } from '../parts/Reminds'
import { Repeats } from '../parts/Repeats'
import { TagField } from '../parts/Tags'
import { clockAt, hoursOf, labelsIn } from '../street/calendar'
import { addDays, dateName, dateOf, weekdayName, type Day } from '../street/days'
import type { CalendarEvent, EventValues, Op } from '../street/ops'
import { nextOn } from '../street/series'
import { withTag } from '../street/tags'
import './EventSheet.css'

type Props = {
  today: Day
  events: readonly CalendarEvent[]
  /** Nothing: a new event. */
  event?: CalendarEvent | undefined
  /** The one it was opened on, or a new one is asked for. */
  day?: Day | undefined
  /** For a new one: what was already written, and the hour. */
  title?: string | undefined
  from?: string | undefined
  /** In the calendar, where a new one may turn out to be a task. */
  onTask?: ((subject: string, due: Day) => void) | undefined
  /** With the day it takes place on, or first does. */
  onAdded: (day: Day) => void
  onClose: () => void
  /** With what is gone then, in words. */
  onDelete: (op: Op, what: string) => void
}

/** The days of a series that a change is for. */
type Which = 'one' | 'later' | 'all'

/** After midnight the evening goes on, but no event can still be on its date: it is on the one that has begun. */
const usualDay = (asked: Day, today: Day) => (asked === today ? dateOf(new Date()) : asked)
/** The next full hour if it is on this date, the morning on any other. */
const usualStart = (day: Day) => (day === dateOf(new Date()) ? clockAt(Math.min(new Date().getHours() + 1, 23) * 60) : '09:00')
/** In minutes. Whole days are quiet unless asked. */
const USUAL_REMINDER: number | null = 10
const ONCE = { repeat_days: null, until: null }
const anHourAfter = (clock: string) => clockAt((hoursOf({ starts_at: clock, ends_at: clock })?.from ?? 0) + 60)

export function EventSheet(props: Props) {
  const { today, events, event, title: written = '', day: asked = today, onTask, onAdded, onClose, onDelete } = props
  const [title, setTitle] = useState(event?.title ?? written)
  const [suggested] = useState(props.from ? asked : usualDay(asked, today))
  const repeated = event !== undefined && event.repeat_days !== null
  const [which, setWhich] = useState<Which>(repeated ? 'one' : 'all')
  /** The event as a whole, also one that takes place once. */
  const every = which === 'all'
  /** The first day and the last one: of the event, and of the part of a series that is changed. */
  const [dates, setDates] = useState({
    all: { day: event?.day ?? suggested, last_day: event?.last_day ?? suggested },
    part: { day: asked, last_day: asked },
  })
  const { day, last_day } = dates[every ? 'all' : 'part']
  const setDays = (to: { day?: Day; last_day?: Day }) => setDates({ ...dates, [every ? 'all' : 'part']: { day, last_day, ...to } })
  const [whole, setWhole] = useState(event ? event.starts_at === null : false)
  const [from, setFrom] = useState(event?.starts_at ?? props.from ?? usualStart(suggested))
  const [to, setTo] = useState(event?.ends_at ?? anHourAfter(from))
  const [repeats, setRepeats] = useState(event?.repeat_days ?? null)
  const [until, setUntil] = useState(event?.until ?? '')
  const [place, setPlace] = useState(event?.place ?? '')
  const [label, setLabel] = useState(event?.label ?? '')
  /** One for each kind, so changing one's mind about the hours loses nothing. */
  const [remindHours, setRemindHours] = useState(event?.starts_at ? (event.remind ?? null) : USUAL_REMINDER)
  const [remindDays, setRemindDays] = useState(event?.starts_at === null ? (event.remind ?? null) : null)
  const [typed, setTyped] = useState('')
  const labels = labelsIn(events)

  const several = whole && last_day > day
  const repeat_days = several || which === 'one' ? null : repeats
  const values: EventValues = {
    title: title.trim(),
    day,
    last_day: whole ? last_day : day,
    starts_at: whole ? null : from,
    ends_at: whole ? null : to,
    repeat_days,
    until: repeat_days === null ? null : until || null,
    place: place.trim(),
    label: withTag([], typed, labels)[0] ?? label,
    remind: whole ? remindDays : remindHours,
  }
  const hours = hoursOf(values)
  const inOrder = whole ? last_day >= day : from !== '' && to !== '' && from !== to
  const never = day !== '' && !!repeat_days && !nextOn({ id: '', actor: '', ...values }, day)
  const ready = values.title !== '' && day !== '' && inOrder && repeat_days !== '' && !never

  const save = () => {
    if (!event) {
      const made = { id: crypto.randomUUID(), ...values }
      void store.change({ do: 'add-event', event: made }, values.title)
      onAdded(nextOn({ ...made, actor: '' }, day) ?? day)
      return onClose()
    }
    const was = every ? event : { ...event, day: asked, last_day: asked, ...(which === 'one' ? ONCE : {}) }
    const changed = (Object.keys(values) as (keyof EventValues)[]).filter((name) => values[name] !== (was[name] ?? null))
    if (!every) {
      const instead = { id: crypto.randomUUID(), ...values }
      if (changed.length > 0) void store.change({ do: 'change-days', id: event.id, day: asked, later: which === 'later', instead }, values.title)
      return onClose()
    }
    // The server moves the last day along with the first unless it is told where it is.
    const names = changed.includes('day') ? [...new Set([...changed, 'last_day' as const])] : changed
    const change = Object.fromEntries(names.map((name) => [name, values[name]])) as Partial<EventValues>
    if (names.length > 0) void store.change({ do: 'edit-event', id: event.id, change }, values.title)
    onClose()
  }

  const remove = ({ id, title }: CalendarEvent) => {
    if (every) return onDelete({ do: 'delete-event', id }, title)
    // The days first: a long name is cut off at the end.
    const what = `${which === 'one' ? '' : 'all from '}${dateName(asked)} of ${title}`
    onDelete({ do: 'change-days', id, day: asked, later: which === 'later', instead: null }, what)
  }

  return (
    <form
      onSubmit={(submitted) => {
        submitted.preventDefault()
        if (ready) save()
      }}
    >
      <h2>{event ? 'Edit event' : 'New event'}</h2>
      {repeated && (
        <Choices
          label="It repeats. Change"
          options={[
            { value: 'one', label: 'Only this one' },
            { value: 'later', label: 'From this one on' },
            { value: 'all', label: 'All' },
          ]}
          chosen={(value) => value === which}
          onChoose={(value) => setWhich(value as Which)}
        />
      )}
      {repeated && every && <p className="hint">Those gone by too. A day that was changed on its own stays as it is.</p>}
      {onTask && <EventOrTask chosen="event" onChoose={() => onTask(title.trim(), day === suggested ? asked : day)} />}
      <Field
        label="What is it?"
        value={title}
        onChange={setTitle}
        maxLength={200}
        autoComplete="off"
        enterKeyHint="done"
        data-autofocus={event ? undefined : true}
      />
      <Choices
        label="How long"
        options={[
          { value: 'hours', label: 'From and to' },
          { value: 'days', label: 'Whole days' },
        ]}
        chosen={(value) => (value === 'days') === whole}
        onChoose={(value) => setWhole(value === 'days')}
      />
      <div className={whole ? 'two-fields' : undefined}>
        <Field
          label={whole ? 'First day' : repeat_days === null ? 'Day' : 'From this day on'}
          type="date"
          value={day}
          min={which === 'later' ? asked : undefined}
          onChange={(next) => setDays({ day: next, ...(last_day < next || !several ? { last_day: next } : {}) })}
          required
        />
        {whole && <Field label="Last day" type="date" value={last_day} min={day} onChange={(next) => setDays({ last_day: next })} required />}
      </div>
      {!whole && (
        <div className="two-fields">
          <Field
            label="From"
            type="time"
            value={from}
            onChange={(next) => {
              // Moved to another hour, it stays as long as it was.
              const moved = hoursOf({ starts_at: next || null, ends_at: next || null })
              if (hours && moved) setTo(clockAt(moved.from + hours.to - hours.from))
              setFrom(next)
            }}
            required
          />
          <Field label="To" type="time" value={to} onChange={setTo} required />
        </div>
      )}
      {!whole && from !== '' && from === to && <p className="hint">It cannot end when it starts.</p>}
      {!whole && day !== '' && to !== '' && to < from && (
        <p className="hint">
          It ends the next morning{repeat_days === null ? `, ${weekdayName(addDays(day, 1))} ${dateName(addDays(day, 1))}` : ''}.
        </p>
      )}
      {!several && which !== 'one' && <Repeats days={repeats} from={day || today} byDate onChange={setRepeats} />}
      {repeat_days !== null && (
        <Field label="Until, if it ends some day" type="date" value={until} min={day} onChange={setUntil} />
      )}
      {never && <p className="hint">None of its days comes before it ends.</p>}
      <Reminds event={{ id: '', actor: '', skip: event?.skip ?? null, ...values }} onChange={whole ? setRemindDays : setRemindHours} />
      <Field label="Place" value={place} onChange={setPlace} maxLength={100} autoComplete="off" enterKeyHint="done" />
      <TagField
        title="Belongs to"
        one="label"
        known={labels}
        tags={label ? [label] : []}
        onTags={(next) => setLabel(next.at(-1) ?? '')}
        typed={typed}
        onTyped={setTyped}
      />
      <SheetActions
        quiet={
          event ? (
            <button type="button" onClick={() => remove(event)}>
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
            {event ? 'Save' : 'Add event'}
          </button>
        }
      />
    </form>
  )
}

/** At the top of both new ones: what was written so far moves over to the other. */
export function EventOrTask({ chosen, onChoose }: { chosen: 'event' | 'task'; onChoose: () => void }) {
  return (
    <Choices
      label="What kind"
      hideLabel
      options={[
        { value: 'event', label: 'Event' },
        { value: 'task', label: 'Task' },
      ]}
      chosen={(value) => value === chosen}
      onChoose={(value) => value !== chosen && onChoose()}
    />
  )
}

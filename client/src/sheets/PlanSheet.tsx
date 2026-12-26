import { useState } from 'react'
import { store } from '../app'
import { Choices, Field, SheetActions, Writing } from '../parts/Form'
import { WhatKind, type AsKind } from '../parts/WhatKind'
import { WhichDay } from '../parts/WhichDay'
import { isNight } from '../street/calendar'
import { addDays, type Day } from '../street/days'
import type { PlanChange, PlannedMeal } from '../street/ops'
import { firstWords } from '../writing'

type Props = {
  today: Day
  /** Nothing: a new one. */
  plan?: PlannedMeal | undefined
  /** For a new one: what was already written, the day it was asked for, and the hour. */
  text?: string | undefined
  day?: Day | undefined
  at?: string | undefined
  /** In the calendar, where a new one may turn out to be something else. */
  onKind?: AsKind | undefined
  onAdded: (day: Day) => void
  onEaten: (plan: PlannedMeal) => void
  onClose: () => void
  onDelete: (plan: PlannedMeal) => void
}

/** To start from, when no hour was clicked. */
const USUAL = '13:00'

/** What is to be eaten on some day. It has no numbers: only what was eaten is counted. */
export function PlanSheet({ today, plan, text: written = '', day: asked = today, at: clicked, onKind, onAdded, onEaten, onClose, onDelete }: Props) {
  const [text, setText] = useState(plan?.text ?? written)
  const [day, setDay] = useState(plan?.day ?? (asked < today ? today : asked))
  const [timed, setTimed] = useState(plan ? plan.at !== null : clicked !== undefined)
  const [at, setAt] = useState(plan?.at ?? clicked ?? USUAL)
  const values = { text: text.trim(), day, at: timed ? at : null }
  const ready = values.text !== '' && day !== '' && at !== ''

  const save = () => {
    if (!plan) {
      void store.change({ do: 'plan-meal', plan: { id: crypto.randomUUID(), ...values } }, firstWords(text))
      onAdded(day)
      return onClose()
    }
    const change: PlanChange = {}
    if (values.text !== plan.text) change.text = values.text
    if (values.day !== plan.day) change.day = values.day
    if (values.at !== plan.at) change.at = values.at
    if (Object.keys(change).length > 0) void store.change({ do: 'edit-plan', id: plan.id, change }, firstWords(text))
    onClose()
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) save()
      }}
    >
      <h2>{plan ? 'Planned meal' : 'Plan a meal'}</h2>
      {onKind && (
        <WhatKind
          chosen="meal"
          onChoose={(kind) => onKind(kind, text.trim(), clicked && isNight(clicked) ? addDays(day, 1) : day, clicked)}
        />
      )}
      <Writing
        label="What will you eat?"
        value={text}
        onChange={setText}
        placeholder="Rajma rice, a bowl of curd"
        maxLength={1000}
        data-autofocus={plan ? undefined : true}
      />
      <WhichDay day={day} today={today} min={today} onChange={setDay} />
      <Choices
        label="At what time"
        options={[
          { value: 'any', label: 'Any time' },
          { value: 'hour', label: 'At an hour' },
        ]}
        chosen={(value) => (value === 'hour') === timed}
        onChoose={(value) => setTimed(value === 'hour')}
      />
      {timed && <Field label="Around" type="time" value={at} onChange={setAt} required />}
      {timed && at !== '' && isNight(at) && <p className="hint">Late that night, before the day ends at 04:00.</p>}
      {plan && plan.day === today && (
        <button
          type="button"
          className="dashed eaten-now"
          disabled={!ready}
          onClick={() => {
            save()
            onEaten({ ...plan, ...values })
          }}
        >
          I have eaten it
        </button>
      )}
      <SheetActions
        quiet={
          plan ? (
            <button type="button" onClick={() => onDelete(plan)}>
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
            {plan ? 'Save' : 'Plan meal'}
          </button>
        }
      />
    </form>
  )
}

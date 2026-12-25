import { useState } from 'react'
import { store } from '../app'
import { CountsFor } from '../parts/CountsFor'
import { Choices, Field, SheetActions } from '../parts/Form'
import { FromTo } from '../parts/FromTo'
import { Repeats } from '../parts/Repeats'
import { WhatKind, type AsKind } from '../parts/WhatKind'
import { clockAfter, isNight } from '../street/calendar'
import { addDays, dateName, type Day } from '../street/days'
import type { Habit, Task, TaskChange } from '../street/ops'

type Props = {
  today: Day
  habits: readonly Habit[]
  /** Nothing: a new task. */
  task?: Task | undefined
  /** For a new one: what was already written, and the day it was asked for. */
  subject?: string | undefined
  due?: Day | undefined
  /** The hour that was clicked in the calendar. */
  from?: string | undefined
  onClose: () => void
  onDelete: (task: Task) => void
  /** In the calendar, where a new one may turn out to be something else. */
  onKind?: AsKind | undefined
}

/** To start from, when no hour was clicked. */
const USUAL_START = '17:00'

export function TaskSheet({ today, habits, task, subject: written = '', due: firstDue, from, onClose, onDelete, onKind }: Props) {
  const tomorrow = addDays(today, 1)
  const [subject, setSubject] = useState(task?.subject ?? written)
  const [due, setDue] = useState(task?.due ?? firstDue ?? today)
  const [picking, setPicking] = useState(due !== today && due !== tomorrow)
  const [repeat_days, setRepeat] = useState(task?.repeat_days ?? null)
  const [timed, setTimed] = useState(task ? !!task.starts_at : from !== undefined)
  const [starts_at, setStart] = useState(task?.starts_at ?? from ?? USUAL_START)
  const [ends_at, setEnd] = useState(task?.ends_at ?? clockAfter(starts_at, 60))
  const wasFor = habits.find(({ task_id }) => task && task_id === task.id)?.id ?? null
  const [countsFor, setCountsFor] = useState<string | null>(wasFor)

  const inOrder = !timed || (starts_at !== '' && ends_at !== '' && starts_at !== ends_at)
  const ready = subject.trim() !== '' && repeat_days !== '' && due !== '' && inOrder
  const showWhen = !task || repeat_days === null

  const save = () => {
    const hours = timed ? { starts_at, ends_at } : { starts_at: null, ends_at: null }
    const values = { subject: subject.trim(), due, repeat_days, ...hours }
    if (!task) {
      void store.change({ do: 'add-task', task: { id: crypto.randomUUID(), ...values } }, values.subject)
      return onClose()
    }
    const change: TaskChange = {}
    if (values.subject !== task.subject) change.subject = values.subject
    if (values.due !== task.due) change.due = values.due
    if (values.repeat_days !== task.repeat_days) change.repeat_days = values.repeat_days
    if (values.starts_at !== (task.starts_at ?? null) || values.ends_at !== (task.ends_at ?? null)) Object.assign(change, hours)
    if (Object.keys(change).length) void store.change({ do: 'edit-task', id: task.id, change }, values.subject)
    if (repeat_days !== null && countsFor !== wasFor) {
      const link = (id: string, task_id: string | null) =>
        void store.change({ do: 'edit-habit', id, change: { task_id } }, habits.find((h) => h.id === id)?.name ?? '')
      if (wasFor) link(wasFor, null)
      if (countsFor) link(countsFor, task.id)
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
      <h2>{task ? 'Edit task' : 'New task'}</h2>
      {onKind && <WhatKind chosen="task" onChoose={(kind) => onKind(kind, subject.trim(), from && isNight(from) ? addDays(due, 1) : due, from)} />}
      <Field
        label="What needs doing?"
        value={subject}
        onChange={setSubject}
        maxLength={200}
        autoComplete="off"
        enterKeyHint="done"
        data-autofocus={task ? undefined : true}
      />
      {showWhen && (
        <>
          <Choices
            label="When"
            options={[
              { value: 'today', label: 'Today' },
              { value: 'tomorrow', label: 'Tomorrow' },
              { value: 'pick', label: picking && due ? dateName(due) : 'Pick a date' },
            ]}
            chosen={(value) => (picking ? value === 'pick' : value === (due === today ? 'today' : 'tomorrow'))}
            onChoose={(value) => {
              setPicking(value === 'pick')
              if (value !== 'pick') setDue(value === 'today' ? today : tomorrow)
            }}
          />
          {picking && (
            <Field label="Date" type="date" value={due} onChange={setDue} min={task ? undefined : today} required />
          )}
        </>
      )}
      <Choices
        label="At what time"
        options={[
          { value: 'any', label: 'Any time' },
          { value: 'hours', label: 'From and to' },
        ]}
        chosen={(value) => (value === 'hours') === timed}
        onChoose={(value) => setTimed(value === 'hours')}
      />
      {timed && (
        <FromTo
          from={starts_at}
          to={ends_at}
          onChange={(start, end) => {
            setStart(start)
            setEnd(end)
          }}
        />
      )}
      {timed && starts_at !== '' && isNight(starts_at) && <p className="hint">Late that night, before the day ends at 04:00.</p>}
      <Repeats days={repeat_days} from={due || today} onChange={setRepeat} />
      {task && repeat_days !== null && <CountsFor habits={habits} chosen={countsFor} onChoose={setCountsFor} />}
      <SheetActions
        quiet={
          task ? (
            <button type="button" onClick={() => onDelete(task)}>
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
            {task ? 'Save' : 'Add task'}
          </button>
        }
      />
    </form>
  )
}

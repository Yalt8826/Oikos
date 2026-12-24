import { useState } from 'react'
import { store } from '../app'
import { Choices, Field, SheetActions } from '../parts/Form'
import { Repeats } from '../parts/Repeats'
import { addDays, dateName, type Day } from '../street/days'
import type { Habit, Task, TaskChange } from '../street/ops'
import { EventOrTask } from './EventSheet'

type Props = {
  today: Day
  habits: readonly Habit[]
  /** Nothing: a new task. */
  task?: Task | undefined
  /** For a new one: what was already written, and the day it was asked for. */
  subject?: string | undefined
  due?: Day | undefined
  onClose: () => void
  onDelete: (task: Task) => void
  /** In the calendar, where a new one may turn out to be an event. */
  onEvent?: ((title: string, day: Day) => void) | undefined
}

export function TaskSheet({ today, habits, task, subject: written = '', due: firstDue, onClose, onDelete, onEvent }: Props) {
  const tomorrow = addDays(today, 1)
  const [subject, setSubject] = useState(task?.subject ?? written)
  const [due, setDue] = useState(task?.due ?? firstDue ?? today)
  const [picking, setPicking] = useState(due !== today && due !== tomorrow)
  const [repeat_days, setRepeat] = useState(task?.repeat_days ?? null)
  const wasFor = habits.find(({ task_id }) => task && task_id === task.id)?.id ?? null
  const [countsFor, setCountsFor] = useState<string | null>(wasFor)

  const ready = subject.trim() !== '' && repeat_days !== '' && due !== ''
  const showWhen = !task || repeat_days === null

  const save = () => {
    const values = { subject: subject.trim(), due, repeat_days }
    if (!task) {
      void store.change({ do: 'add-task', task: { id: crypto.randomUUID(), ...values } }, values.subject)
      return onClose()
    }
    const change: TaskChange = {}
    if (values.subject !== task.subject) change.subject = values.subject
    if (values.due !== task.due) change.due = values.due
    if (values.repeat_days !== task.repeat_days) change.repeat_days = values.repeat_days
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
      {onEvent && <EventOrTask chosen="task" onChoose={() => onEvent(subject.trim(), due)} />}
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
      <Repeats days={repeat_days} from={due || today} onChange={setRepeat} />
      {task && repeat_days !== null && habits.length > 0 && (
        <Choices
          label="Counts for a habit"
          options={[{ value: null, label: 'None' }, ...habits.map(({ id, name }) => ({ value: id, label: name }))]}
          chosen={(id) => id === countsFor}
          onChoose={setCountsFor}
        />
      )}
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

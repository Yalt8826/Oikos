import { useState } from 'react'
import { store } from '../app'
import { Choices, Field, SheetActions } from '../lit/Form'
import { addDays, dateName, weekdayOf, type Day } from '../street/days'
import type { Habit, Task, TaskChange } from '../street/ops'

type Props = {
  today: Day
  habits: readonly Habit[]
  /** Nothing: a new task. */
  task?: Task | undefined
  due?: Day | undefined
  onClose: () => void
  onDelete: (task: Task) => void
}

const EVERY_DAY = '0123456'
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
type Repeat = 'never' | 'daily' | 'some'

export function TaskSheet({ today, habits, task, due: firstDue, onClose, onDelete }: Props) {
  const tomorrow = addDays(today, 1)
  const [subject, setSubject] = useState(task?.subject ?? '')
  const [due, setDue] = useState(task?.due ?? firstDue ?? today)
  const [picking, setPicking] = useState(due !== today && due !== tomorrow)
  const [days, setDays] = useState(task?.repeat_days ?? '')
  const [repeat, setRepeat] = useState<Repeat>(!days ? 'never' : days === EVERY_DAY ? 'daily' : 'some')
  const wasLit = habits.find(({ task_id }) => task && task_id === task.id)?.id ?? null
  const [lights, setLights] = useState<string | null>(wasLit)

  const repeat_days = repeat === 'never' ? null : repeat === 'daily' ? EVERY_DAY : days
  const ready = subject.trim() !== '' && repeat_days !== '' && due !== ''
  const showWhen = !task || repeat === 'never'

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
    if (repeat_days !== null && lights !== wasLit) {
      const link = (id: string, task_id: string | null) =>
        void store.change({ do: 'edit-habit', id, change: { task_id } }, habits.find((h) => h.id === id)?.name ?? '')
      if (wasLit) link(wasLit, null)
      if (lights) link(lights, task.id)
    }
    onClose()
  }

  const toggleDay = (digit: string) =>
    setDays(days.includes(digit) ? days.replace(digit, '') : [...days, digit].sort().join(''))

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) save()
      }}
    >
      <Field
        label={task ? 'Edit task' : 'New task'}
        value={subject}
        onChange={setSubject}
        placeholder="What needs doing?"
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
        label="Repeats"
        options={[
          { value: 'never', label: 'Never' },
          { value: 'daily', label: 'Every day' },
          { value: 'some', label: 'Some days' },
        ]}
        chosen={(value) => value === repeat}
        onChoose={(value) => {
          setRepeat(value as Repeat)
          if (value === 'some' && (days === '' || days === EVERY_DAY)) setDays(String(weekdayOf(due || today)))
        }}
      />
      {repeat === 'some' && (
        <div className="weekdays">
          <Choices
            label="On which days"
            hideLabel
            options={LETTERS.map((label, n) => ({ value: String(n), label, say: NAMES[n] ?? label }))}
            chosen={(digit) => days.includes(digit)}
            onChoose={toggleDay}
          />
          {days === '' && <p className="hint">Choose at least one day.</p>}
        </div>
      )}
      {task && repeat !== 'never' && habits.length > 0 && (
        <Choices
          label="Lights a habit"
          options={[{ value: null, label: 'None' }, ...habits.map(({ id, name }) => ({ value: id, label: name }))]}
          chosen={(id) => id === lights}
          onChoose={setLights}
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

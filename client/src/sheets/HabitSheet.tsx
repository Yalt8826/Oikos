import { useState } from 'react'
import { store } from '../app'
import { Choices, Field, SheetActions } from '../lit/Form'
import type { Habit, HabitChange, Task } from '../street/ops'

type Props = {
  tasks: readonly Task[]
  /** Nothing: a new habit. */
  habit?: Habit | undefined
  onName: (name: string) => void
  onClose: () => void
  onDelete: (habit: Habit) => void
}

const TIMES = [1, 2, 3, 4, 5, 6, 7].map((value) => ({ value, label: String(value) }))

export function HabitSheet({ tasks, habit, onName, onClose, onDelete }: Props) {
  const repeating = tasks.filter(({ repeat_days }) => repeat_days !== null)
  const [name, setName] = useState(habit?.name ?? '')
  const [perWeek, setPerWeek] = useState(habit?.per_week ?? 7)
  const [byTask, setByTask] = useState(Boolean(habit?.task_id))
  const [taskId, setTaskId] = useState(habit?.task_id ?? repeating[0]?.id ?? null)
  const ready = name.trim() !== '' && (!byTask || taskId !== null)

  const save = () => {
    const values = { name: name.trim(), per_week: perWeek, task_id: byTask ? taskId : null }
    if (!habit) {
      void store.change({ do: 'add-habit', habit: { id: crypto.randomUUID(), ...values } }, values.name)
      return onClose()
    }
    const change: HabitChange = {}
    if (values.name !== habit.name) change.name = values.name
    if (values.per_week !== habit.per_week) change.per_week = values.per_week
    if (values.task_id !== habit.task_id) change.task_id = values.task_id
    if (Object.keys(change).length) void store.change({ do: 'edit-habit', id: habit.id, change }, values.name)
    onClose()
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) save()
      }}
    >
      <Field
        label="Name"
        value={name}
        onChange={(value) => {
          setName(value)
          onName(value)
        }}
        placeholder="Gym, reading, sleep by one"
        maxLength={60}
        autoComplete="off"
        enterKeyHint="done"
        data-autofocus={habit ? undefined : true}
      />
      <Choices label="Times a week" options={TIMES} chosen={(n) => n === perWeek} onChoose={setPerWeek} />
      <Choices
        label="How it lights up"
        options={[
          { value: 'me', label: 'I tick it' },
          { value: 'task', label: 'A task does' },
        ]}
        chosen={(value) => (value === 'task') === byTask}
        onChoose={(value) => setByTask(value === 'task')}
      />
      {byTask &&
        (repeating.length ? (
          <div className="which-task">
            <Choices
              label="Which task"
              hideLabel
              options={repeating.map(({ id, subject }) => ({ value: id, label: subject }))}
              chosen={(id) => id === taskId}
              onChoose={setTaskId}
            />
            <p className="hint">Ticking the task lights the window. It is one tick for both.</p>
          </div>
        ) : (
          <p className="hint">There is no repeating task yet. Add one on Today first.</p>
        ))}
      <SheetActions
        quiet={
          habit ? (
            <button type="button" onClick={() => onDelete(habit)}>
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
            {habit ? 'Save' : 'Build it'}
          </button>
        }
      />
    </form>
  )
}

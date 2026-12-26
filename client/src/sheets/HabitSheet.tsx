import { useState } from 'react'
import { store } from '../app'
import { Choices, Field, SheetActions } from '../parts/Form'
import { Weekdays } from '../parts/Weekdays'
import type { Habit, HabitChange, Task } from '../street/ops'

type Props = {
  tasks: readonly Task[]
  /** Nothing: a new habit. */
  habit?: Habit | undefined
  onClose: () => void
  onDelete: (habit: Habit) => void
}

const TIMES = [1, 2, 3, 4, 5, 6, 7].map((value) => ({ value, label: String(value) }))

export function HabitSheet({ tasks, habit, onClose, onDelete }: Props) {
  const repeating = tasks.filter(({ repeat_days }) => repeat_days !== null)
  const [name, setName] = useState(habit?.name ?? '')
  const [perWeek, setPerWeek] = useState(habit?.per_week ?? 7)
  const [onSetDays, setOnSetDays] = useState(Boolean(habit?.repeat_days))
  const [setDays, chooseDays] = useState(habit?.repeat_days ?? '')
  const [byTask, setByTask] = useState(Boolean(habit?.task_id))
  const [taskId, setTaskId] = useState(habit?.task_id ?? repeating[0]?.id ?? null)
  /** A task that ticks it has days of its own. */
  const planned = onSetDays && !byTask
  const times = onSetDays && setDays ? setDays.length : perWeek
  const chooseTimes = (count: number) => {
    setPerWeek(count)
    setOnSetDays(false)
  }
  const ready = name.trim() !== '' && (!byTask || taskId !== null) && !(planned && setDays === '')

  const save = () => {
    const values = {
      name: name.trim(),
      per_week: times,
      repeat_days: planned && setDays.length < 7 ? setDays : null,
      task_id: byTask ? taskId : null,
    }
    if (!habit) {
      void store.change({ do: 'add-habit', habit: { id: crypto.randomUUID(), ...values } }, values.name)
      return onClose()
    }
    const change: HabitChange = {}
    if (values.name !== habit.name) change.name = values.name
    if (values.per_week !== habit.per_week) change.per_week = values.per_week
    if (values.repeat_days !== (habit.repeat_days ?? null)) change.repeat_days = values.repeat_days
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
      <h2>{habit ? 'Edit habit' : 'New habit'}</h2>
      <Field
        label="Name"
        value={name}
        onChange={setName}
        placeholder="Gym, reading, sleep by one"
        maxLength={60}
        autoComplete="off"
        enterKeyHint="done"
        data-autofocus={habit ? undefined : true}
      />
      {!byTask && (
        <Choices
          label="How often"
          options={[
            { value: 'times', label: 'Times a week' },
            { value: 'days', label: 'Set days' },
          ]}
          chosen={(value) => (value === 'days') === onSetDays}
          onChoose={(value) => (value === 'days' ? setOnSetDays(true) : chooseTimes(times))}
        />
      )}
      {planned ? (
        <>
          <Weekdays days={setDays} onChange={chooseDays} />
          {setDays && <p className="hint">{often(times)}</p>}
        </>
      ) : (
        <div className={byTask ? undefined : 'weekdays'}>
          <Choices label="Times a week" hideLabel={!byTask} options={TIMES} chosen={(n) => n === times} onChoose={chooseTimes} />
        </div>
      )}
      <Choices
        label="How it gets ticked"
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
            <p className="hint">One tick for both: ticking the task ticks the habit.</p>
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
            {habit ? 'Save' : 'Add habit'}
          </button>
        }
      />
    </form>
  )
}

const often = (times: number) =>
  times === 7 ? 'Every day.' : `${times === 1 ? 'Once' : `${times} times`} a week. Done on another day, it counts too.`

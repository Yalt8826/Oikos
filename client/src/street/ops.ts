import type { Day } from './days'

export type Task = {
  id: string
  subject: string
  /** One-time: the day it is due. Repeating: the first day it can fall on. */
  due: Day
  /** Weekdays as digits, Monday 0; null for a one-time task. */
  repeat_days: string | null
  actor: string
}
export type Habit = {
  id: string
  name: string
  per_week: number
  /** The repeating task it follows, if any. */
  task_id: string | null
  position: number
  actor: string
  days: readonly Day[]
}
/** The data as /api/state gives it. */
export type Street = {
  tasks: readonly Task[]
  done: readonly { task_id: string; day: Day }[]
  habits: readonly Habit[]
  /** Where the next habit is built; places are never reused. */
  next_position: number
}

export type TaskChange = Partial<Pick<Task, 'subject' | 'due' | 'repeat_days'>>
export type HabitChange = Partial<Pick<Habit, 'name' | 'per_week' | 'task_id'>>

/** Everything the app can change. Each one is safe to send twice. */
export type Op =
  | { do: 'add-task'; task: Pick<Task, 'id' | 'subject' | 'due' | 'repeat_days'> }
  | { do: 'edit-task'; id: string; change: TaskChange }
  | { do: 'delete-task'; id: string }
  | { do: 'tick-task'; id: string; day: Day; on: boolean }
  | { do: 'add-habit'; habit: Pick<Habit, 'id' | 'name' | 'per_week' | 'task_id'> }
  | { do: 'edit-habit'; id: string; change: HabitChange }
  | { do: 'delete-habit'; id: string }
  | { do: 'tick-habit'; id: string; day: Day; on: boolean }

export const EMPTY: Street = { tasks: [], done: [], habits: [], next_position: 0 }

export function request(op: Op): { method: string; path: string; body?: unknown } {
  switch (op.do) {
    case 'add-task':
      return { method: 'POST', path: '/tasks', body: op.task }
    case 'edit-task':
      return { method: 'PATCH', path: `/tasks/${op.id}`, body: op.change }
    case 'delete-task':
      return { method: 'DELETE', path: `/tasks/${op.id}` }
    case 'tick-task':
      return { method: op.on ? 'PUT' : 'DELETE', path: `/tasks/${op.id}/done/${op.day}` }
    case 'add-habit':
      return { method: 'POST', path: '/habits', body: op.habit }
    case 'edit-habit':
      return { method: 'PATCH', path: `/habits/${op.id}`, body: op.change }
    case 'delete-habit':
      return { method: 'DELETE', path: `/habits/${op.id}` }
    case 'tick-habit':
      return { method: op.on ? 'PUT' : 'DELETE', path: `/habits/${op.id}/ticks/${op.day}` }
  }
}

/**
 * What the street looks like after a change, worked out here so it shows at once and without a
 * connection. Mirrors server/src/oikos/street.py; the server's own answer replaces it later.
 */
export function apply(street: Street, op: Op): Street {
  switch (op.do) {
    case 'add-task':
      if (street.tasks.some(({ id }) => id === op.task.id)) return street
      return { ...street, tasks: [...street.tasks, { ...op.task, actor: 'human' }] }
    case 'edit-task': {
      const tasks = street.tasks.map((task) => (task.id === op.id ? { ...task, ...op.change } : task))
      const once = tasks.some(({ id, repeat_days }) => id === op.id && repeat_days === null)
      return { ...street, tasks, habits: once ? unlink(street.habits, op.id) : street.habits }
    }
    case 'delete-task':
      return {
        ...street,
        tasks: street.tasks.filter(({ id }) => id !== op.id),
        done: street.done.filter(({ task_id }) => task_id !== op.id),
        habits: unlink(street.habits, op.id),
      }
    case 'tick-task':
      return tickTask(street, op.id, op.day, op.on)
    case 'add-habit': {
      if (street.habits.some(({ id }) => id === op.habit.id)) return street
      const position = street.next_position
      const habit: Habit = { ...op.habit, position, actor: 'human', days: [] }
      const habits = [...street.habits, tickPastDays(street, habit)]
      return { ...street, habits, next_position: position + 1 }
    }
    case 'edit-habit':
      return {
        ...street,
        habits: street.habits.map((habit) =>
          habit.id === op.id ? tickPastDays(street, { ...habit, ...op.change }) : habit,
        ),
      }
    case 'delete-habit':
      return { ...street, habits: street.habits.filter(({ id }) => id !== op.id) }
    case 'tick-habit': {
      const habit = street.habits.find(({ id }) => id === op.id)
      if (habit?.task_id) return tickTask(street, habit.task_id, op.day, op.on)
      return { ...street, habits: setLit(street.habits, (h) => h.id === op.id, op.day, op.on) }
    }
  }
}

/** Ticks a task and the habit that follows it: there is only one tick. */
function tickTask(street: Street, taskId: string, day: Day, on: boolean): Street {
  const task = street.tasks.find(({ id }) => id === taskId)
  if (!task) return street
  const others = street.done.filter((done) => done.task_id !== taskId || done.day !== day)
  if (on && task.repeat_days === null && others.some((done) => done.task_id === taskId)) {
    return street // a one-time task is done once
  }
  return {
    ...street,
    done: on ? [...others, { task_id: taskId, day }] : others,
    habits: setLit(street.habits, (habit) => habit.task_id === taskId, day, on),
  }
}

function setLit(
  habits: readonly Habit[],
  which: (habit: Habit) => boolean,
  day: Day,
  on: boolean,
): readonly Habit[] {
  return habits.map((habit) => {
    if (!which(habit) || habit.days.includes(day) === on) return habit
    const days = on ? [...habit.days, day].sort() : habit.days.filter((ticked) => ticked !== day)
    return { ...habit, days }
  })
}

function tickPastDays(street: Street, habit: Habit): Habit {
  if (!habit.task_id) return habit
  const past = street.done.filter(({ task_id }) => task_id === habit.task_id).map(({ day }) => day)
  return { ...habit, days: [...new Set([...habit.days, ...past])].sort() }
}

function unlink(habits: readonly Habit[], taskId: string): readonly Habit[] {
  return habits.map((habit) => (habit.task_id === taskId ? { ...habit, task_id: null } : habit))
}

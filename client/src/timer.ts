import { buzz, store } from './app'
import { dayToEnd, weekdayName, type Day } from './street/days'
import { subtaskTick, tickInQueue } from './street/marks'
import type { Habit, Session, Street, Subtask, Task } from './street/ops'
import { runningSession, stamp } from './street/sessions'
import type { View } from './street/store'

/** Starting one timer stops any other; street/ops.ts and the server see to that. */
export function startTimer(task: Task, today: Day, subtask?: Subtask) {
  buzz('medium')
  const of = { task_id: task.id, subtask_id: subtask?.id ?? null }
  const session = { id: crypto.randomUUID(), ...of, day: today, started_at: stamp(new Date()) }
  void store.change({ do: 'start-session', session }, subtask?.name ?? task.subject)
}

export function stopTimer(session: Session, about: string) {
  buzz('medium')
  const now = stamp(new Date())
  // The phone's clock may have been set back since.
  const ended_at = now > session.started_at ? now : session.started_at
  void store.change({ do: 'edit-session', id: session.id, change: { ended_at } }, about)
}

/** Work stops and the next day begins, unless it has begun meanwhile. There is no way back. */
export function endDay({ street }: View, day: Day) {
  const now = new Date()
  if (dayToEnd(now, street.day_ends) !== day) return
  buzz('medium')
  const running = runningSession(street)
  if (running) stopTimer(running, street.tasks.find(({ id }) => id === running.task_id)?.subject ?? 'the session')
  void store.change({ do: 'end-day', day, at: stamp(now) }, weekdayName(day))
}

/** A finished task needs no timer. */
function stopIfRunning(street: Street, taskId: string | null, about: string) {
  const running = runningSession(street)
  if (running && running.task_id === taskId) stopTimer(running, about)
}

/** Ticks or unticks a task today, or tries a refused tick again. */
export function tickTask({ street, queue }: View, task: Task, done: boolean, today: Day) {
  buzz()
  const unsent = tickInQueue(queue, { task: task.id }, today)
  if (unsent?.refused !== undefined) return void store.retry(unsent.key)
  if (!done) stopIfRunning(street, task.id, task.subject)
  void store.change({ do: 'tick-task', id: task.id, day: today, on: !done }, task.subject)
}

/** The same for a step of a task. It stays ticked, whichever day it is. */
export function tickSubtask({ street, queue }: View, subtask: Subtask, today: Day) {
  buzz()
  const unsent = subtaskTick(queue, subtask.id)
  if (unsent?.refused !== undefined) return void store.retry(unsent.key)
  const done = subtask.done_on === null
  const running = runningSession(street)
  if (done && running?.subtask_id === subtask.id) stopTimer(running, subtask.name)
  void store.change({ do: 'tick-subtask', id: subtask.id, day: done ? today : null }, subtask.name)
}

/** The same for a habit. */
export function tickHabit({ street, queue }: View, habit: Habit, today: Day) {
  buzz()
  const unsent = tickInQueue(queue, { task: habit.task_id, habit: habit.id }, today)
  if (unsent?.refused !== undefined) return void store.retry(unsent.key)
  const on = !habit.days.includes(today)
  if (on) stopIfRunning(street, habit.task_id, habit.name)
  void store.change({ do: 'tick-habit', id: habit.id, day: today, on }, habit.name)
}

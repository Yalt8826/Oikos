import { buzz, store } from './app'
import { dayToEnd, weekdayName, type Day } from './street/days'
import { subtaskTick, tickInQueue } from './street/marks'
import type { Habit, Op, Subtask, Task } from './street/ops'
import { cut, nowOr, turnNow, workOf, type Plan } from './street/pomodoro'
import { runningSession, stamp } from './street/sessions'
import type { View } from './street/store'

/** Starting one timer stops any other; street/ops.ts and the server see to that. With a plan it goes on in rounds. */
export function startTimer(task: Task, today: Day, subtask: string | null, plan: Plan | null) {
  buzz('medium')
  stopRounds()
  const since = stamp(new Date())
  const session = { id: crypto.randomUUID(), task_id: task.id, subtask_id: subtask, day: today, started_at: since }
  if (!plan) return void store.change({ do: 'start-session', session }, task.subject)
  const ids = [session.id, ...Array.from({ length: plan.rounds - 1 }, () => crypto.randomUUID())]
  const op: Op = { do: 'start-session', session: { ...session, kind: 'pomodoro' } }
  void store.turn({ ...plan, task_id: task.id, ids, round: 1, resting: false, since }, [op], task.subject)
}

const nameOf = (id: string) => store.view.street.tasks.find((task) => task.id === id)?.subject ?? 'the session'

/** No round comes after this one. */
function stopRounds() {
  const { pomodoro, street } = store.view
  if (!pomodoro) return
  const at = nowOr(pomodoro.since, Date.now())
  void store.turn(null, cut(pomodoro, street, at), nameOf(pomodoro.task_id))
}

/** Stops whatever is being timed, also while it rests. */
export function stopTimer() {
  buzz('medium')
  stopRounds()
  const running = runningSession(store.view.street)
  if (!running) return
  // The phone's clock may have been set back since.
  const ended_at = nowOr(running.started_at, Date.now())
  void store.change({ do: 'edit-session', id: running.id, change: { ended_at } }, nameOf(running.task_id))
}

/** A break before its time, or the next round before the break is over. */
export function turnTimer() {
  const { pomodoro, street } = store.view
  if (!pomodoro) return
  buzz('medium')
  const next = turnNow(pomodoro, street, Date.now())
  void store.turn(next.pomodoro, next.ops, nameOf(pomodoro.task_id))
}

/** Home was seen. */
export const forgetRounds = () => void store.turn(null, [], '')

/** Work stops and the next day begins, unless it has begun meanwhile. There is no way back. */
export function endDay({ street }: View, day: Day) {
  const now = new Date()
  if (dayToEnd(now, street.day_ends) !== day) return
  if (workOf(store.view)) stopTimer()
  else buzz('medium')
  void store.change({ do: 'end-day', day, at: stamp(now) }, weekdayName(day))
}

/** A finished task needs no timer. */
function stopIfRunning(view: View, taskId: string | null) {
  if (workOf(view)?.task_id === taskId) stopTimer()
}

/** Ticks or unticks a task today, or tries a refused tick again. */
export function tickTask(view: View, task: Task, done: boolean, today: Day) {
  buzz()
  const unsent = tickInQueue(view.queue, { task: task.id }, today)
  if (unsent?.refused !== undefined) return void store.retry(unsent.key)
  if (!done) stopIfRunning(view, task.id)
  void store.change({ do: 'tick-task', id: task.id, day: today, on: !done }, task.subject)
}

/** The same for a step of a task. It stays ticked, whichever day it is. */
export function tickSubtask(view: View, subtask: Subtask, today: Day) {
  buzz()
  const unsent = subtaskTick(view.queue, subtask.id)
  if (unsent?.refused !== undefined) return void store.retry(unsent.key)
  const done = subtask.done_on === null
  if (done && workOf(view)?.session.subtask_id === subtask.id) stopTimer()
  void store.change({ do: 'tick-subtask', id: subtask.id, day: done ? today : null }, subtask.name)
}

/** The same for a habit. */
export function tickHabit(view: View, habit: Habit, today: Day) {
  buzz()
  const unsent = tickInQueue(view.queue, { task: habit.task_id, habit: habit.id }, today)
  if (unsent?.refused !== undefined) return void store.retry(unsent.key)
  const on = !habit.days.includes(today)
  if (on) stopIfRunning(view, habit.task_id)
  void store.change({ do: 'tick-habit', id: habit.id, day: today, on }, habit.name)
}

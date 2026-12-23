import type { Street, Subtask } from './ops'

/** The steps of a task, in the order they were written. */
export const subtasksOf = (street: Street, taskId: string): Subtask[] =>
  street.subtasks.filter(({ task_id }) => task_id === taskId)

/** '1 of 3 subtasks', or nothing for a task without any. */
export function subtasksLine(street: Street, taskId: string): string {
  const all = subtasksOf(street, taskId)
  const done = all.filter(({ done_on }) => done_on !== null).length
  return all.length > 0 ? `${done} of ${all.length} ${all.length === 1 ? 'subtask' : 'subtasks'}` : ''
}

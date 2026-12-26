import type { Mark } from '../parts/HabitCard'
import type { Day } from './days'
import type { Op } from './ops'
import type { Queued } from './storage'
import type { View } from './store'

/** The newest unsent tick for a task or habit on a day. A habit that follows a task shares its tick. */
export function tickInQueue(
  queue: readonly Queued[],
  ids: { task?: string | null; habit?: string | null },
  day: Day,
): Queued | undefined {
  return queue.findLast(({ op }) => {
    if (op.do === 'tick-task') return op.id === ids.task && op.day === day
    if (op.do === 'tick-habit') return op.id === ids.habit && op.day === day
    return false
  })
}

/** The newest unsent tick of a subtask. */
export const subtaskTick = (queue: readonly Queued[], id: string) =>
  queue.findLast(({ op }) => op.do === 'tick-subtask' && op.id === id)

/** While the connection works, a tick is on its way for a moment only, so it simply shows as done. */
export function markOf(done: boolean, unsent: Queued | undefined, view: Pick<View, 'lostSince'>): Mark {
  if (unsent?.refused !== undefined) return 'stuck'
  if (!done) return 'open'
  return unsent && view.lostSince ? 'queued' : 'done'
}

/** Changes waiting for a connection: not refused, and not a delete that can still be undone. */
export function waiting(queue: readonly Queued[], now = Date.now()): number {
  return queue.filter(({ refused, holdUntil }) => refused === undefined && !(holdUntil && holdUntil > now)).length
}

const WHAT: Record<Op['do'], string> = {
  'add-task': 'This new task',
  'edit-task': 'This change',
  'delete-task': 'Deleting this',
  'tick-task': 'This tick',
  'add-habit': 'This new habit',
  'edit-habit': 'This change',
  'delete-habit': 'Deleting this',
  'tick-habit': 'This tick',
  'add-subtask': 'This new subtask',
  'edit-subtask': 'This change',
  'tick-subtask': 'This tick',
  'delete-subtask': 'Deleting this subtask',
  'start-session': 'This timer',
  'add-session': 'This session',
  'edit-session': 'This session',
  'delete-session': 'Deleting this session',
  'add-note': 'This note',
  'edit-note': 'This note',
  'delete-note': 'Deleting this note',
  'add-page': 'This note',
  'edit-page': 'This note',
  'delete-page': 'Deleting this note',
  'add-meal': 'This meal',
  'edit-meal': 'This meal',
  'count-meal': 'These numbers',
  'ask-meal': 'Asking again',
  'delete-meal': 'Deleting this meal',
  'plan-meal': 'This planned meal',
  'edit-plan': 'This change',
  'delete-plan': 'Deleting this planned meal',
  'eat-plan': 'This meal',
  'add-quote': 'This quote',
  'edit-quote': 'This quote',
  'delete-quote': 'Deleting this quote',
  'add-event': 'This event',
  'edit-event': 'This change',
  'delete-event': 'Deleting this event',
  'change-days': 'This change',
  'add-activity': 'This activity',
  'edit-activity': 'This change',
  'delete-activity': 'Deleting this activity',
  'end-day': 'Starting the next day',
}

export const didntSave = (op: Op) => `${WHAT[op.do]} didn't save`

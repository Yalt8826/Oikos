import { store } from './app'
import type { Day } from './street/days'
import type { Note, Page, PlannedMeal, Task } from './street/ops'
import { stamp } from './street/sessions'

/** A note on a task or one of its steps: a new one, or new words for one that is there. */
export function saveTaskNote(task: Task, note: Note | undefined, text: string, subtaskId: string | null) {
  if (note) {
    const moved = subtaskId !== (note.subtask_id ?? null)
    if (text === note.text && !moved) return
    const change = { text, ...(moved ? { subtask_id: subtaskId } : {}) }
    return void store.change({ do: 'edit-note', id: note.id, ...change }, task.subject)
  }
  const made = { id: crypto.randomUUID(), task_id: task.id, subtask_id: subtaskId, text, written_at: stamp(new Date()) }
  void store.change({ do: 'add-note', note: made }, task.subject)
}

/** What a note says that is only a photo. */
export const ONLY_A_PHOTO = 'Photo'

type Written = { text: string; tags?: readonly string[]; photo?: string | null }

/** For the notebook. */
export function addPage({ text, tags = [], photo }: Written) {
  const page = { id: crypto.randomUUID(), text: text || ONLY_A_PHOTO, written_at: stamp(new Date()), tags }
  void store.change({ do: 'add-page', page, ...(photo ? { photo } : {}) }, firstWords(page.text))
}

export function editPage(page: Page, { text, tags = [], photo }: Written) {
  const now = text || ONLY_A_PHOTO
  const change = {
    ...(now === page.text ? {} : { text: now }),
    ...(tags.join() === (page.tags ?? []).join() ? {} : { tags }),
    ...(photo ? { photo } : {}),
  }
  if (Object.keys(change).length > 0) void store.change({ do: 'edit-page', id: page.id, ...change }, firstWords(now))
}

/** What a longer text is called where there is one line for it. */
export function firstWords(text: string) {
  const line = text.trim().split('\n')[0] ?? ''
  return line.length <= 60 ? line : `${line.slice(0, 59).trimEnd()}…`
}

/** Counted later, by an agent: logging never waits for that. */
export function logMeal(text: string, day: Day, photo: string | null = null) {
  const meal = { id: crypto.randomUUID(), day, eaten_at: stamp(new Date()), text }
  void store.change({ do: 'add-meal', meal, ...(photo ? { photo } : {}) }, firstWords(text))
}

/** It is a meal then, and waits for its numbers. Gives back what takes that back. */
export function eatPlan({ id, actor: _, ...plan }: PlannedMeal, today: Day) {
  const about = firstWords(plan.text)
  void store.change({ do: 'eat-plan', id, day: today, at: stamp(new Date()) }, about)
  return () => {
    void store.change({ do: 'delete-meal', id }, about)
    void store.change({ do: 'plan-meal', plan: { ...plan, id: crypto.randomUUID() } }, about)
  }
}

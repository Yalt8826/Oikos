import { store } from './app'
import type { Day } from './street/days'
import type { Note, Page, Task } from './street/ops'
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

/** The same for the notebook. */
export function savePage(page: Page | undefined, text: string) {
  if (page) {
    if (text !== page.text) void store.change({ do: 'edit-page', id: page.id, text }, firstWords(text))
    return
  }
  const made = { id: crypto.randomUUID(), text, written_at: stamp(new Date()) }
  void store.change({ do: 'add-page', page: made }, firstWords(text))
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

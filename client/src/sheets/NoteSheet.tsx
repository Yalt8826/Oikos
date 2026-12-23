import { useState } from 'react'
import { store } from '../app'
import { SheetActions, Writing } from '../parts/Form'
import type { Note, Task } from '../street/ops'
import { stamp } from '../street/sessions'

type Props = {
  task: Task
  /** Nothing: a new note. */
  note?: Note | undefined
  onClose: () => void
  onDelete: (note: Note) => void
}

export function NoteSheet({ task, note, onClose, onDelete }: Props) {
  const [text, setText] = useState(note?.text ?? '')
  const ready = text.trim() !== ''

  const save = () => {
    const written = text.trim()
    if (!note) {
      const made = { id: crypto.randomUUID(), task_id: task.id, text: written, written_at: stamp(new Date()) }
      void store.change({ do: 'add-note', note: made }, task.subject)
    } else if (written !== note.text) {
      void store.change({ do: 'edit-note', id: note.id, text: written }, task.subject)
    }
    onClose()
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) save()
      }}
    >
      <h2>{note ? 'Edit note' : 'New note'}</h2>
      <Writing
        label="Note"
        hideLabel
        value={text}
        onChange={setText}
        maxLength={5000}
        data-autofocus={note ? undefined : true}
      />
      <SheetActions
        quiet={
          note ? (
            <button type="button" onClick={() => onDelete(note)}>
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
            {note ? 'Save' : 'Add note'}
          </button>
        }
      />
    </form>
  )
}

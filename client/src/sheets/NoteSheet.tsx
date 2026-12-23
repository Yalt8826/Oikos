import { useState } from 'react'
import { store } from '../app'
import { SheetActions, Writing } from '../parts/Form'
import type { Note } from '../street/ops'

type Props = { note: Note; about: string; onClose: () => void; onDelete: () => void }

export function NoteSheet({ note, about, onClose, onDelete }: Props) {
  const [text, setText] = useState(note.text)
  const ready = text.trim() !== ''
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!ready) return
        if (text.trim() !== note.text) void store.change({ do: 'edit-note', id: note.id, text: text.trim() }, about)
        onClose()
      }}
    >
      <h2>Edit note</h2>
      <Writing label="Note" hideLabel value={text} onChange={setText} maxLength={5000} />
      <SheetActions
        quiet={
          <button type="button" onClick={onDelete}>
            Delete
          </button>
        }
        main={
          <button type="submit" disabled={!ready}>
            Save
          </button>
        }
      />
    </form>
  )
}

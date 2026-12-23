import { useState } from 'react'
import { SheetActions, Writing } from '../parts/Form'
import { SubtaskPicker } from '../parts/SubtaskPicker'
import type { Subtask } from '../street/ops'

type Props = {
  /** What it says now. Nothing: a new note. */
  was?: string | undefined
  maxLength: number
  /** For a note on a task: its steps, and the one it is for. */
  subtasks?: readonly Subtask[]
  subtask?: string | null | undefined
  onSave: (text: string, subtask: string | null) => void
  onClose: () => void
  onDelete: () => void
}

export function NoteSheet({ was, maxLength, subtasks = [], subtask: wasFor = null, onSave, onClose, onDelete }: Props) {
  const [text, setText] = useState(was ?? '')
  const [subtask, setSubtask] = useState(wasFor)
  const isNew = was === undefined
  const ready = text.trim() !== ''
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!ready) return
        onSave(text.trim(), subtask)
        onClose()
      }}
    >
      <h2>{isNew ? 'New note' : 'Edit note'}</h2>
      <Writing
        label="Note"
        hideLabel
        value={text}
        onChange={setText}
        maxLength={maxLength}
        data-autofocus={isNew || undefined}
      />
      <SubtaskPicker subtasks={subtasks} chosen={subtask} onChoose={setSubtask} />
      <SheetActions
        quiet={
          <button type="button" onClick={isNew ? onClose : onDelete}>
            {isNew ? 'Close' : 'Delete'}
          </button>
        }
        main={
          <button type="submit" disabled={!ready}>
            {isNew ? 'Add note' : 'Save'}
          </button>
        }
      />
    </form>
  )
}

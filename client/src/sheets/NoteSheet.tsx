import { useState } from 'react'
import { SheetActions, Writing } from '../parts/Form'

type Props = {
  /** What it says now. Nothing: a new note. */
  was?: string | undefined
  maxLength: number
  onSave: (text: string) => void
  onClose: () => void
  onDelete: () => void
}

export function NoteSheet({ was, maxLength, onSave, onClose, onDelete }: Props) {
  const [text, setText] = useState(was ?? '')
  const isNew = was === undefined
  const ready = text.trim() !== ''
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!ready) return
        onSave(text.trim())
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

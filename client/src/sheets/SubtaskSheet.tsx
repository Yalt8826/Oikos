import { useState } from 'react'
import { store } from '../app'
import { Field, SheetActions, Writing } from '../parts/Form'
import type { Subtask, Task } from '../street/ops'

const LONGEST = 200

/** Several at once: splitting a task up is one thought, not one window for every step. */
export function NewSubtasksSheet({ task, onClose }: { task: Task; onClose: () => void }) {
  const [text, setText] = useState('')
  const names = text.split('\n').flatMap((line) => line.trim() || [])
  const tooLong = names.some((name) => name.length > LONGEST)
  const ready = names.length > 0 && !tooLong
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!ready) return
        for (const name of names) {
          const subtask = { id: crypto.randomUUID(), task_id: task.id, name }
          void store.change({ do: 'add-subtask', subtask }, name)
        }
        onClose()
      }}
    >
      <h2>New subtasks</h2>
      <Writing
        label="Subtasks"
        hideLabel
        placeholder="One on each line"
        value={text}
        onChange={setText}
        maxLength={5000}
        data-autofocus
      />
      {tooLong && <p className="hint">One of these is too long. Up to {LONGEST} letters each.</p>}
      <SheetActions
        quiet={
          <button type="button" onClick={onClose}>
            Close
          </button>
        }
        main={
          <button type="submit" disabled={!ready}>
            {names.length > 1 ? `Add ${names.length} subtasks` : 'Add subtask'}
          </button>
        }
      />
    </form>
  )
}

type Props = { subtask: Subtask; hasWork: boolean; onClose: () => void; onDelete: () => void }

export function SubtaskSheet({ subtask, hasWork, onClose, onDelete }: Props) {
  const [name, setName] = useState(subtask.name)
  const said = name.trim()
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (said === '') return
        if (said !== subtask.name) void store.change({ do: 'edit-subtask', id: subtask.id, name: said }, said)
        onClose()
      }}
    >
      <h2>Edit subtask</h2>
      <Field label="Subtask" value={name} onChange={setName} maxLength={LONGEST} autoComplete="off" enterKeyHint="done" />
      {hasWork && <p className="hint">If you delete it, its sessions and notes stay with the task.</p>}
      <SheetActions
        quiet={
          <button type="button" onClick={onDelete}>
            Delete
          </button>
        }
        main={
          <button type="submit" disabled={said === ''}>
            Save
          </button>
        }
      />
    </form>
  )
}

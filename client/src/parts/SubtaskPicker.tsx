import type { Subtask } from '../street/ops'
import { Select } from './Form'

type Props = {
  /** Those of the task. Without any there is nothing to pick. */
  subtasks: readonly Subtask[]
  chosen: string | null
  onChoose: (id: string | null) => void
}

const WHOLE = ''

/** Which step a session or a note is for. */
export function SubtaskPicker({ subtasks, chosen, onChoose }: Props) {
  if (subtasks.length === 0) return null
  // One that was deleted leaves its work with the task.
  const value = subtasks.some(({ id }) => id === chosen) ? (chosen ?? WHOLE) : WHOLE
  return (
    <Select
      label="For"
      value={value}
      options={[
        { value: WHOLE, label: 'The whole task' },
        ...subtasks.map(({ id, name, done_on }) => ({
          value: id,
          label: done_on ? `${name} (done)` : name,
          under: true,
          quiet: done_on !== null,
        })),
      ]}
      onChange={(id) => onChoose(id === WHOLE ? null : id)}
    />
  )
}

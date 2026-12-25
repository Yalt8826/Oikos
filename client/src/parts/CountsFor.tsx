import type { Habit } from '../street/ops'
import { Choices } from './Form'

type Props = { habits: readonly Habit[]; chosen: string | null; onChoose: (habit: string | null) => void }

/** The habit a task or an activity ticks. Nothing to choose while there are no habits. */
export function CountsFor({ habits, chosen, onChoose }: Props) {
  if (habits.length === 0) return null
  return (
    <Choices
      label="Counts for a habit"
      options={[{ value: null, label: 'None' }, ...habits.map(({ id, name }) => ({ value: id, label: name }))]}
      chosen={(id) => id === chosen}
      onChoose={onChoose}
    />
  )
}

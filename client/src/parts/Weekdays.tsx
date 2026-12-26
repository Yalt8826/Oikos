import { Choices } from './Form'

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

type Props = {
  /** As digits in order, Monday 0. */
  days: string
  onChange: (days: string) => void
}

/** Any of the seven, and at least one of them. */
export function Weekdays({ days, onChange }: Props) {
  return (
    <div className="weekdays">
      <Choices
        label="On which days"
        hideLabel
        options={LETTERS.map((label, n) => ({ value: String(n), label, say: NAMES[n] ?? label }))}
        chosen={(digit) => days.includes(digit)}
        onChoose={(digit) => onChange(days.includes(digit) ? days.replace(digit, '') : [...days, digit].sort().join(''))}
      />
      {days === '' && <p className="hint">Choose at least one day.</p>}
    </div>
  )
}

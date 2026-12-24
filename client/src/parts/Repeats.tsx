import { useState } from 'react'
import { weekdayOf, type Day } from '../street/days'
import { Choices } from './Form'

const EVERY_DAY = '0123456'
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

type Props = {
  /** Weekdays as digits, Monday 0; null for never. Empty while none is chosen yet. */
  days: string | null
  /** Its weekday is the first one suggested. */
  from: Day
  onChange: (days: string | null) => void
}

/** Never, every day, or on some of the weekdays. */
export function Repeats({ days, from, onChange }: Props) {
  /** Kept while never or every day is chosen, so changing one's mind loses nothing. */
  const [some, setSome] = useState(days === EVERY_DAY ? '' : (days ?? ''))
  const [picking, setPicking] = useState(some !== '')
  const pick = (chosen: string) => {
    setSome(chosen)
    onChange(chosen)
  }
  return (
    <>
      <Choices
        label="Repeats"
        options={[
          { value: 'never', label: 'Never' },
          { value: 'daily', label: 'Every day' },
          { value: 'some', label: 'Some days' },
        ]}
        chosen={(value) => value === (days === null ? 'never' : picking ? 'some' : 'daily')}
        onChoose={(value) => {
          setPicking(value === 'some')
          if (value === 'some') pick(some || String(weekdayOf(from)))
          else onChange(value === 'daily' ? EVERY_DAY : null)
        }}
      />
      {days !== null && picking && (
        <div className="weekdays">
          <Choices
            label="On which days"
            hideLabel
            options={LETTERS.map((label, n) => ({ value: String(n), label, say: NAMES[n] ?? label }))}
            chosen={(digit) => days.includes(digit)}
            onChoose={(digit) => pick(days.includes(digit) ? days.replace(digit, '') : [...days, digit].sort().join(''))}
          />
          {days === '' && <p className="hint">Choose at least one day.</p>}
        </div>
      )}
    </>
  )
}

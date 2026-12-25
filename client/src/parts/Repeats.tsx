import { useState } from 'react'
import { weekdayOf, type Day } from '../street/days'
import { Choices } from './Form'

const EVERY_DAY = '0123456'
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const BY_WEEK = [
  { value: 'never', label: 'Never' },
  { value: 'daily', label: 'Every day' },
  { value: 'some', label: 'Some days' },
]
const BY_DATE = [
  { value: 'month', label: 'Every month' },
  { value: 'year', label: 'Every year' },
]

type Props = {
  /** Weekdays as digits, Monday 0; 'month' or 'year'; null for never. Empty while no weekday is chosen yet. */
  days: string | null
  /** Its weekday is the first one suggested, and by month or year it is its date. */
  from: Day
  /** Whether it can come round by month and year too. */
  byDate?: boolean
  onChange: (days: string | null) => void
}

/** Never, every day, on some of the weekdays, or once a month or a year. */
export function Repeats({ days, from, byDate = false, onChange }: Props) {
  const dated = days === 'month' || days === 'year'
  /** Kept while something else is chosen, so changing one's mind loses nothing. */
  const [some, setSome] = useState(days === EVERY_DAY || dated ? '' : (days ?? ''))
  const [picking, setPicking] = useState(some !== '')
  const pick = (chosen: string) => {
    setSome(chosen)
    onChange(chosen)
  }
  const now = days === null ? 'never' : dated ? days : picking ? 'some' : 'daily'
  return (
    <>
      <div className="repeats">
        <Choices
          label="Repeats"
          options={byDate ? [...BY_WEEK, ...BY_DATE] : BY_WEEK}
          chosen={(value) => value === now}
          onChoose={(value) => {
            setPicking(value === 'some')
            if (value === 'some') pick(some || String(weekdayOf(from)))
            else onChange(value === 'never' ? null : value === 'daily' ? EVERY_DAY : value)
          }}
        />
      </div>
      {days !== null && now === 'some' && (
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
      {days === 'month' && from.slice(8) > '28' && <p className="hint">In a shorter month it is on the last day.</p>}
      {days === 'year' && from.endsWith('-02-29') && <p className="hint">In other years it is on 28 February.</p>}
    </>
  )
}
